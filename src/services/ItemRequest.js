import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import CataloguesModel from "../models/CataloguesModel";
import ItemRequestModel from "../models/ItemRequestModel";
import ps from "../models/PrismaModel";
import UnitsModel from "../models/UnitsModel";
import { CatalogueExample } from "./Catalogues";
import { HandleLog } from "./Log";
import { ServicesUnits } from "./Units";

const model = ItemRequestModel;

export class ServicesItemRequest {
  unique_id = "";
  catalogue_id = "";
  catalogue_name = "";
  inventory_id = "";
  catalogue_version = 0;
  unit_id = "";
  unit_name = "";
  description = "";
  inquiry_id = "";
  purchase_request_id = "";
  quantity = 0;
  created_by = "";
  sn = "";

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
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },

      include: {
        people: {
          include: {
            position: true,
          },
        },
        catalogue: true,
      },
    });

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
      include: {
        catalogue: true,
        inquiry: true,
        inventory: {
          include: {
            catalogue: true,
          },
        },
        purchase_request: true,
        unit: true,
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
      if (!this.catalogue_name) throw new Error(`item request error : catalogue_name harus di isi`);
      if (!this.inquiry_id) throw new Error(`item request error : inquiry_id harus di isi`);
      if (!this.unit_name) throw new Error(`item request error : unit_name harus di isi`);
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // const upsert = await ps.$transaction(async (tx) => {
    // Handle catalogue insertion
    if (this.catalogue_name) {
      const create = await this.handleCatalogue(
        this.catalogue_id,
        this.catalogue_name,
        this.sn,
        this.created_by,
        "item",
        tx
      );

      this.catalogue_id = this.catalogue_id || (await create.unique_id);
      this.catalogue_name = this.catalogue_name || (await create.name);
      this.catalogue_version = this.catalogue_version || (await create.version);
    }

    // Handle unit insertion
    if (this.unit_name) {
      const unit = await this.handleUnit(this.unit_id, this.unit_name, this.created_by, tx);
      this.unit_id = unit.unique_id;
    }

    // Insert or update inventories
    const result = await tx.item_request.upsert({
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
    });

    if (!result) {
      throw new Error(`Failed to upsert ${result}`);
    }

    // Insert log
    await this.insertLog({
      data: this,
      reference: "item_request",
      referenceId: result.unique_id,
      action: existingData ? "update" : "add",
      createdBy: this.created_by,
      transaction: tx.logs,
      newVersion,
    });

    // return result;
    // });

    return {
      success: true,
      message: result,
    };
  }

  // handle catalogue
  async handleCatalogue(uid, catalogueName, sn, createdBy, type = "item", tx) {
    var unique_id;
    if (uid) {
      unique_id = uid;
    } else {
      unique_id = await GenerateString();
    }

    var dataCatalogue = {
      unique_id: unique_id,
      name: catalogueName,
      type: type,
      created_by: createdBy,
    };

    if (sn) {
      dataCatalogue = { ...dataCatalogue, sn };
    }

    const catalogue = new CatalogueExample(dataCatalogue);
    const find = await catalogue.get();

    if (!find) {
      const upsert = await catalogue.upsert(tx);

      return upsert.message;
    } else {
      return find;
    }
  }

  // handle unit
  async handleUnit(unitId, unitName, createdBy, tx) {
    const find = await UnitsModel.findUnique({
      where: {
        unique_id: unitId,
      },
    });

    if (find) {
      return find.unique_id;
    } else {
      const dataUnit = {
        unique_id: unitId,
        name: unitName,
        created_by: createdBy,
      };

      const unit = new ServicesUnits(dataUnit);
      const result = await unit.upsert(tx);

      return result.message;
    }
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
