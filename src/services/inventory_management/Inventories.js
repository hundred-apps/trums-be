import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import CataloguesModel from "../../models/CataloguesModel";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import ps from "../../models/PrismaModel";
import UnitsModel from "../../models/UnitsModel";
import { CatalogueExample } from "../Catalogues";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";

const model = InventoriesModel;

export class ServicesInventories {
  unique_id = "";
  unique_code = "";
  catalogue_id = "";
  catalogue_name = "";
  location_id = "";
  location_name = "";
  is_traceable = false;
  sn = "";
  unit_id = "";
  unit_name = "";
  quantity = 0;
  cost = 0;
  selling_price = 0;
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  created_by = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
      this.#set(data);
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
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        catalogue: true,
        unit: true,
        inspection_item: true,
        inventory_movement_item: true,
        location: true,
        people: true,
        item_request: true,
        contact: true,
        maintenances: true,
        pricelists_item: true,
        stok_opname_item: true,
      },
    });

    return !existingData ? false : existingData;
  }

  async GetWithContactId() {
    if (!this.contact_id) {
      return false;
    }

    const existingData = await model.findMany({
      where: { contact_id: this.contact_id },
      include: {
        catalogue: true,
        unit: true,
        inspection_item: true,
        inventory_movement_item: true,
        location: true,
        people: true,
        item_request: true,
        contact: true,
        maintenances: true,
        pricelists_item: true,
        stok_opname_item: true,
      },
    });

    return !existingData ? false : existingData;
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
      include: {
        catalogue: true,
        unit: true,
        inspection_item: true,
        inventory_movement_item: true,
        location: true,
        people: true,
        item_request: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      // if (!this.catalogue_id) throw new Error(`inventory error : catalogue_id harus di isi`);
      // if (!this.location_id) throw new Error(`inventory error : location_id harus di isi`);
      if (!this.unit_name) throw new Error(`inventory error : unit_name harus di isi`);
      if (!this.selling_price) throw new Error(`inventory error : selling_price harus di isi`);
    }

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

    // const upsert = await ps.$transaction(async (tx) => {
    //   try {
    // Handle catalogue insertion
    if (this.catalogue_name) {
      const catalogue = await this.handleCatalogue(tx, this.catalogue_name, this.created_by);
      this.catalogue_id = await catalogue.unique_id;
    }

    // Handle location
    if (this.location_name) {
      const location = await this.handleCatalogue(tx, this.location_name, this.created_by, "place");
      this.location_id = await location.unique_id;
    }

    // Handle unit insertion
    if (this.unit_name) {
      const unit = await this.handleUnit(tx, this.unit_name, this.created_by);
      this.unit_id = unit.unique_id;
    }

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
        this.quantity = find.quantity + this.quantity;
      }
    }

    if (this.contact_id) {
      const dataContact = {
        unique_id: this.contact_id,
        name: this.contact_name,
        version: this.version,
      };

      if (this.contact_id) dataContact.unique_id = this.contact_id;
      const contact = await new ServiceContact(dataContact);

      const find = await contact.get(tx);

      if (!find) throw new Error(`contact tidak ditemukan`);

      this.contact_name = find.name;
      this.contact_version = +find.version;
    }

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

    // Check if data exists
    if (!existingData) {
      throw new Error(`Inventory not found `);
    }

    // Calculate new quantity
    let newQuantity;
    if (type === "in") {
      newQuantity = existingData.quantity + this.quantity;
    } else if (type === "out") {
      // type === "out" validation
      if (existingData.quantity === 0) {
        throw new Error("Stok kosong");
      }

      if (existingData.quantity < this.quantity) {
        throw new Error(
          `Stok tidak mencukupi: diminta ${this.quantity} unit, tetapi hanya tersedia ${existingData.quantity} unit.`
        );
      }

      newQuantity = existingData.quantity - this.quantity;
    } else {
      throw new Error(`type must in or out`);
    }

    // Update inventory
    const result = await tx.inventories.update({
      where: { unique_id: this.unique_id },
      data: {
        quantity: newQuantity,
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
    const upsert = await catalogue.upsert(tx);

    return upsert.message;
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
