import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { GetManyReferenceChecklist } from "../../helper/HelperChecklist";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperTrailQuantity } from "../../helper/HelperItemRequestTrail";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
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
  catalogue_version = 1;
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
  files = [];
  type_file = "";
  version = 0;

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

  async get(tx) {
    const db = tx ? tx.inventories : model;
    var where;

    if (!this.unique_id && !this.catalogue_id) {
      return false;
    }

    if (this.catalogue_id && this.location_id) {
      where = { catalogue_id: this.catalogue_id, location_id: this.location_id };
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

    const existingData = await db.findFirst({
      where: where,
      include: config.includes,
    });

    if (!existingData) {
      return false;
    }

    if (existingData && !tx) {
      // langsung attach trail quantities
      await HelperTrailQuantity(existingData.unique_id, existingData);
      await GetManyReferenceChecklist("inventories", existingData);

      const findFiles = await HelperGetFiles("inventories", existingData.unique_id, tx);
      existingData.files = findFiles;
    }

    return existingData;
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
        await GetManyReferenceChecklist("inventories", item);
        const findFiles = await HelperGetFiles("inventories", item.unique_id);
        item.files = findFiles;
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
    let savedFiles = [];

    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get(tx);
      const newVersion = await HandleVersion(existingData);
      const { files, type_file, ...data } = this;

      data.version = +newVersion;
      savedFiles = files;

      if (data.selling_price) data.selling_price = +data.selling_price;
      if (data.location_version) data.location_version = +data.location_version;
      if (data.is_traceable) data.is_traceable = JSON.parse(data.is_traceable);
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.quantity) data.quantity = +data.quantity ?? 0;
      if (data.cost) data.cost = +data.cost;
      if (data.contact_version) data.contact_version = +data.contact_version;

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (!data.unique_code && !existingData.unique_code) {
        const Ucode = await generatePricetagCode(tx.inventories, `INV/TMP`.toUpperCase());
        data.unique_code = Ucode;
      }

      // handle quantity
      if (data.is_traceable && !existingData?.quantity && data.quantity == null) {
        data.quantity = 1;
      }

      if (!existingData) {
        // Handle catalogue insertion
        let UpsertCatalogue = await HelperCatalogue(tx, data);

        if (UpsertCatalogue) {
          data.catalogue_id = await UpsertCatalogue.unique_id;
          if (!data.catalogue_version) data.catalogue_version = UpsertCatalogue.version;
        }

        // Handle location
        // if (!data.location_id && data.location_name) {
        const dataLocation = {
          catalogue_id: data.location_id ?? null,
          catalogue_name: data.location_name ?? null,
          created_by: data.created_by,
        };

        let UpsertLocation = await HelperCatalogue(tx, dataLocation, "place");

        if (!data.location_version && UpsertLocation) data.location_version = UpsertLocation.version;
      }

      // Handle unit insertion
      const units = await HelperUnit(tx, data);

      delete data.catalogue_name;
      delete data.location_name;

      if (data.catalogue_id && data.location_id && data.is_traceable === false) {
        const find = await tx.inventories.findFirst({
          where: {
            AND: [
              { catalogue_id: { contains: data.catalogue_id } },
              { location_id: { contains: data.location_id } },
              { is_traceable: false },
            ],
          },
        });

        if (find) {
          data.unique_id = find.unique_id;
          data.unique_code = find.unique_code;
          if (data.type === "out") {
            data.quantity = find.quantity - data.quantity;
          } else {
            data.quantity = find.quantity + data.quantity;
          }
        }
      }

      // throw new Error("stop");

      delete data.type;

      // contact
      let UpsertContact;
      if (data.contact_name && !data.contact_id) {
        // Buat unit baru karena hanya ada nama
        const Upsert = await new ServiceContact({
          name: data.contact_name,
        }).upsert(tx);

        UpsertContact = Upsert.message;
      } else if (data.contact_id) {
        UpsertContact = await validateEntity(tx, "contacts", data.contact_id, "contact");

        if (!UpsertContact) {
          if (data.contact_name) {
            // Kalau contact_name ada, buat baru
            const Upsert = await new ServiceContact({
              unique_id: data.contact_id,
              name: data.contact_name,
              created_by: data.created_by,
            }).upsert(tx);

            UpsertContact = Upsert.message;
          } else {
            // Unit tidak ada dan nama tidak ada → error
            throw new Error(`contact dengan ID ${data.contact_id} tidak ditemukan`);
          }
        }
      }

      if (UpsertContact) {
        data.contact_name = data.contact_name ?? UpsertContact.name;
        data.contact_version = data.contact_version ?? UpsertContact.version;
      }

      let newQuantity;
      if (type) {
        if (existingData) data.unique_id = existingData.unique_id;

        if (type === "in") {
          newQuantity = !existingData ? 0 + +data.quantity : +data.quantity + +existingData.quantity;

          if (existingData) {
            delete data.location_id;
            delete data.location_name;
          }
        } else if (type === "out") {
          if (!existingData) throw new Error("inventory not found");

          // type === "out" validation
          if (+existingData.quantity === 0 && data.quantity > 0) {
            throw new Error("Stok kosong");
          }

          if (+existingData.quantity < +data.quantity) {
            throw new Error(
              `Stok tidak mencukupi: diminta ${+data.quantity} unit, tetapi hanya tersedia ${+existingData.quantity} unit.`,
            );
          }

          newQuantity = +existingData.quantity - +data.quantity;
        } else {
          throw new Error(`type must in or out`);
        }

        data.quantity = +newQuantity;
      }

      // Insert or update inventories
      const result = await tx.inventories.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          created_by: undefined,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
        },
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
            },
          },
          unit: true,
          location: true,
        },
      });

      if (!result.unique_id) throw new Error(`Failed to upsert ${result}`);

      // handle file
      await HelperInsertFiles(tx, files, result, "inventories", type_file);

      // Insert log
      await this.insertLog({
        data: data,
        reference: "inventories",
        referenceId: result.unique_id,
        action: existingData ? "update" : "add",
        createdBy: data.created_by,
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
        action: existingData ? "update" : "add",
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`inventories error : Failed to upsert  ${error.message}`);
    }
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
    const existingData = await this.get(tx);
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
        catalogue: {
          include: {
            brand: {
              select: {
                name: true,
              },
            },
          },
        },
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
