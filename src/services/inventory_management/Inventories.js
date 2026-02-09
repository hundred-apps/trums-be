import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { HelperTrailQuantity } from "../../helper/HelperItemRequestTrail";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import { CatalogueExample } from "../Catalogues";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";

const model = InventoriesModel;
const config = TableConfig["inventories"];

export class ServicesInventories {
  unique_id = "";
  unique_code = "";
  catalogue_id = "";
  catalogue_name = "";
  location_id = "";
  location_name = "";
  location_version = 0;
  is_traceable = false;
  sn = "";
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  quantity = 0;
  cost = 0;
  selling_price = 0;
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  created_by = "";
  type = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async get() {
    var where;

    if (!this.unique_id && !this.catalogue_id) {
      return false;
    }

    if (this.catalogue_id) {
      where = { catalogue_id: this.catalogue_id };
    }

    if (this.unique_id) {
      where = { unique_id: this.unique_id };
    }

    // if (this.catalogue_name) {
    //   where = {
    //     catalogue: {
    //       name: this.catalogue_name,
    //     },
    //   };
    // }

    const existingData = await model.findFirst({
      where: where,
      include: config.includes,
    });

    if (!existingData) {
      return false;
    }

    if (existingData) {
      // langsung attach trail quantities
      await HelperTrailQuantity(existingData.unique_id, existingData);

      return existingData;
    } else {
      return false;
    }
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });

    if (get.length > 0) {
      for (const item of get) {
        await HelperTrailQuantity(item.unique_id, item);
      }
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx, type) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (this.selling_price) this.selling_price = +this.selling_price;
    if (this.quantity) this.quantity = +this.quantity;

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVENTORY");
      this.unique_code = Ucode;
    }

    // handle quantity
    if (this.is_traceable && !existingData?.quantity && this.quantity == null) {
      this.quantity = 1;
    }

    if (!existingData) {
      // Handle catalogue insertion
      let UpsertCatalogue = await HelperCatalogue(tx, this);

      this.catalogue_id = await UpsertCatalogue.unique_id;
      if (!this.catalogue_version) this.catalogue_version = UpsertCatalogue.version;

      // Handle location
      // if (!this.location_id && this.location_name) {
      const dataLocation = {
        catalogue_id: this.location_id ?? null,
        catalogue_name: this.location_name ?? null,
        created_by: this.created_by,
      };
      //   // const location = await this.handleCatalogue(tx, this.location_name, this.created_by, "place");
      //   let UpsertLocation = await HelperCatalogue(tx, dataLocation, "place");

      //   this.location_id = await UpsertLocation.unique_id;
      //   this.location_version = this.location_version ?? UpsertLocation.version;
      // }

      let UpsertLocation = await HelperCatalogue(tx, dataLocation, "place");

      if (!this.location_version && UpsertLocation) this.location_version = UpsertLocation.version;
    }

    // Handle unit insertion
    const units = await HelperUnit(tx, this);

    delete this.catalogue_name;
    delete this.location_name;

    if (this.catalogue_id && this.location_id && this.is_traceable === false) {
      const find = await tx.inventories.findFirst({
        where: {
          AND: [
            { catalogue_id: { contains: this.catalogue_id } },
            { location_id: { contains: this.location_id } },
            { is_traceable: false },
          ],
        },
      });
      if (find) {
        this.unique_id = find.unique_id;
        this.unique_code = find.unique_code;
        if (this.type === "out") {
          this.quantity = find.quantity - this.quantity;
        } else {
          this.quantity = find.quantity + this.quantity;
        }
      }
    }

    delete this.type;

    // contact
    let UpsertContact;
    if (this.contact_name && !this.contact_id) {
      // Buat unit baru karena hanya ada nama
      const Upsert = await new ServiceContact({
        name: this.contact_name,
      }).upsert(tx);

      UpsertContact = Upsert.message;
    } else if (this.contact_id) {
      UpsertContact = await validateEntity(tx, "contacts", this.contact_id, "contact");

      if (!UpsertContact) {
        if (this.contact_name) {
          // Kalau contact_name ada, buat baru
          const Upsert = await new ServiceContact({
            unique_id: this.contact_id,
            name: this.contact_name,
            created_by: this.created_by,
          }).upsert(tx);

          UpsertContact = Upsert.message;
        } else {
          // Unit tidak ada dan nama tidak ada → error
          throw new Error(`contact dengan ID ${this.contact_id} tidak ditemukan`);
        }
      }
    }

    if (UpsertContact) {
      this.contact_name = this.contact_name ?? UpsertContact.name;
      this.contact_version = this.contact_version ?? UpsertContact.version;
    }

    let newQuantity;
    if (type) {
      if (existingData) this.unique_id = existingData.unique_id;

      if (type === "in") {
        newQuantity = !existingData ? 0 + +this.quantity : +existingData.quantity + +this.quantity;

        if (existingData) {
          delete this.location_id;
          delete this.location_name;
        }
      } else if (type === "out") {
        if (!existingData) throw new Error("inventory not found");

        // type === "out" validation
        if (+existingData.quantity === 0) {
          throw new Error("Stok kosong");
        }

        if (+existingData.quantity < +this.quantity) {
          throw new Error(
            `Stok tidak mencukupi: diminta ${+this.quantity} unit, tetapi hanya tersedia ${+existingData.quantity} unit.`,
          );
        }

        newQuantity = +existingData.quantity - +this.quantity;
      } else {
        throw new Error(`type must in or out`);
      }

      this.quantity = +newQuantity;
    }

    // throw new Error("stop");

    // Insert or update inventories
    const result = await tx.inventories.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
      },
      create: {
        ...this,
        created_at: generateDate,
        updated_at: generateDate,
      },
      include: {
        catalogue: true,
        unit: true,
        location: true,
      },
    });

    if (!result.unique_id) throw new Error(`Failed to upsert ${result}`);

    // Insert log
    await this.insertLog({
      data: this,
      reference: "inventories",
      referenceId: result.unique_id,
      action: existingData ? "update" : "add",
      createdBy: this.created_by,
      transaction: tx.logs,
      newVersion,
    });

    // return result;
    // } catch (error) {
    //   throw new Error(`Failed to upsert ${error}`);
    // }
    // });

    return {
      success: true,
      message: result,
    };
  }

  /**
   * update quantity tipe ('in' atau 'out')
   *
   * in = ditambah
   * out = dikurang
   *
   * @param {import('@prisma/client').PrismaClient} tx - Prisma transaction instance
   * @param {string} type - Tipe transaksi, bisa 'in' atau 'out'
   * @returns {Promise<Array>} Daftar transaksi yang sesuai dengan tipe
   */
  async update_quantity(tx, type) {
    // Validate input type
    if (!["in", "out"].includes(type)) {
      throw new Error("inventory movement error : type must be 'in' or 'out'");
    }

    // Prepare data
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);

    if (!this.unique_id && !existingData) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // Calculate new quantity
    let newQuantity;
    if (type === "in") {
      newQuantity = +existingData.quantity + +this.quantity;
    } else if (type === "out") {
      // type === "out" validation
      if (+existingData.quantity === 0) {
        throw new Error("Stok kosong");
      }

      if (+existingData.quantity < +this.quantity) {
        throw new Error(
          `Stok tidak mencukupi: diminta ${+this.quantity} unit, tetapi hanya tersedia ${+existingData.quantity} unit.`,
        );
      }

      newQuantity = +existingData.quantity - +this.quantity;
    } else {
      throw new Error(`type must in or out`);
    }

    // Update inventory
    const result = await tx.inventories.upsert({
      where: { unique_id: existingData.unique_id },

      data: {
        quantity: +newQuantity,
        version: +newVersion,
        updated_at: generateDate,
      },
      include: {
        catalogue: true,
        unit: true,
        location: true,
      },
    });

    if (!result.unique_id) {
      throw new Error(`Failed to update inventory: ${result}`);
    }

    // Insert log
    await this.insertLog({
      data: this,
      reference: "inventories",
      referenceId: result.unique_id,
      action: existingData ? "update" : "add",
      createdBy: this.created_by,
      transaction: tx.logs,
      newVersion,
    });

    return {
      success: true,
      message: result,
    };
  }

  // handle catalogue
  async handleCatalogue(tx, catalogueName, createdBy, type = "item") {
    const dataCatalogue = {
      name: catalogueName,
      type: type,
      created_by: createdBy,
    };

    dataCatalogue.unique_id = type === "item" ? this.catalogue_id : this.location_id;

    const catalogue = await new CatalogueExample(dataCatalogue);
    const find = await catalogue.get();

    if (!find) {
      const upsert = await catalogue.upsert(tx);
      return upsert.message;
    } else {
      return find;
    }
  }

  // handle unit
  async handleUnit(tx, unitName, createdBy) {
    const dataUnit = {
      name: unitName,
      created_by: createdBy,
    };

    if (this.unit_id) {
      dataUnit.unique_id = this.unit_id;
    }

    const unit = await new ServicesUnits(dataUnit);
    const upsert = await unit.upsert(tx);

    return upsert.message;
  }

  //  insert log
  async insertLog({ data, reference, referenceId, action, createdBy, transaction, newVersion }) {
    const dataLog = {
      dataLog: data,
      reference: reference,
      reference_id: referenceId,
      action: action,
      created_by: createdBy,
      version: +newVersion,
    };

    const log = new HandleLog(dataLog);
    const insertLog = await log.create(transaction);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async delete() {
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await model.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
