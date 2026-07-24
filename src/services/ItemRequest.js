import TableConfig from "../config/TableConfig";
import { HelperDelete } from "../helper/HelperDelete";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import { CountStokItemRequest } from "../helper/HelperItemRequest";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import CataloguesModel from "../models/CataloguesModel";
import ItemRequestModel from "../models/ItemRequestModel";
import UnitsModel from "../models/UnitsModel";
import { CatalogueExample } from "./Catalogues";
import { ServicesItemRequestTrail } from "./ItemRequestTrail";
import { HandleLog } from "./Log";
import { ServicesUnits } from "./Units";

const model = ItemRequestModel;
const config = TableConfig["item_request"];

export class ServicesItemRequest {
  unique_id = "";
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  brand_name = "";
  catalogue_description = "";
  inventory_id = "";
  inventory_version = 0;
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  description = "";
  inquiry_id = "";
  inquiry_version = 0;
  quantity = 0;
  created_by = "";
  sn = "";
  note = "";
  request_qty = 0;
  approved_qty = 0;
  rejected_qty = 0;
  remaining_qty = 0;
  files = [];
  type_file = "";
  is_deleted = false;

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
      include: config.includes,
    });

    if (!existingData) {
      return false;
    }

    const findFiles = await HelperGetFiles("item_request", existingData.unique_id);
    existingData.files = findFiles;

    await CountStokItemRequest(existingData);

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
        const findFiles = await HelperGetFiles("item_request", item.unique_id);
        item.files = findFiles;

        await CountStokItemRequest(item);
      }
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    let savedFiles = [];

    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { item_request_trail, files, type_file, ...data } = this;
    data.version = +newVersion;

    savedFiles = files;

    try {
      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);
      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.inventory_version) data.inventory_version = +data.inventory_version;
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.inquiry_version) data.inquiry_version = +data.inquiry_version;
      if (data.quantity) data.quantity = +data.quantity;
      if (data.request_qty) data.request_qty = +data.request_qty;
      if (data.approved_qty) data.approved_qty = +data.approved_qty;
      if (data.rejected_qty) data.rejected_qty = +data.rejected_qty;
      if (data.remaining_qty) data.remaining_qty = +data.remaining_qty;

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "item_request", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      // if (files && files.length > 1) throw new Error("file only 1");

      ["approved_qty", "request_qty", "rejected_qty", "quantity"].forEach((key) => {
        if (data[key]) data[key] = +data[key];
      });

      const request = data?.request_qty ?? existingData?.request_qty ?? 0;
      const approved = data?.approved_qty ?? existingData?.approved_qty ?? 0;
      const rejected = data?.rejected_qty ?? existingData?.rejected_qty ?? 0;
      if (data.unit_name) data.unit_name = data.unit_name;

      const processed = approved + rejected;
      const remaining = request - processed;

      if (remaining < 0) {
        throw new Error(
          `Item request error: total approved + rejected (${processed}) melebihi stok yang tersedia (${request})`,
        );
      }

      data.remaining_qty = remaining;

      if (data.remaining_qty < 0) data.remaining_qty = 0; // jaga agar tidak negatif

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (!existingData) {
        if (data.inquiry_id) {
          const findInq = await validateEntity(tx, "inquiries", data.inquiry_id, "inquiry");
          data.inquiry_version = data.inquiry_version ? +data.inquiry_version : findInq.version;
        }

        if (data.inventory_id) {
          const findInvent = await validateEntity(tx, "inventories", data.inventory_id, "inventory");
          data.inventory_version = data.inventory_version ? +data.inventory_version : findInvent.version;
        }
      }

      // const upsert = await ps.$transaction(async (tx) => {
      // Handle catalogue insertion
      if (data.catalogue_name || data.catalogue_id) {
        const create = await this.handleCatalogue(
          data.catalogue_id,
          data.catalogue_name,
          data.sn,
          data.brand_name,
          data.catalogue_description,
          data.created_by,
          "item",
          tx,
        );

        delete data.catalogue_description;
        delete data.brand_name;

        data.catalogue_id = data.catalogue_id || (await create.unique_id);
        data.catalogue_name = data.catalogue_name || (await create.name);
        data.catalogue_version = +data.catalogue_version || (await +create.version);
      }

      // Handle unit insertion
      if (data.unit_name || data.unit_id) {
        const unit = await this.handleUnit(data.unit_id, data.unit_name, data.created_by, tx);

        data.unit_id = unit.unique_id;
        data.unit_version = data.unit_version ? data.unit_version : unit.version;
      }

      // Insert or update inventories
      const result = await tx.item_request.upsert({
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
      });

      if (!result) {
        throw new Error(`Failed to upsert ${result}`);
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "item_request", type_file);

      // Insert log
      await this.insertLog({
        data: data,
        reference: "item_request",
        referenceId: result.unique_id,
        action: existingData ? "update" : "add",
        createdBy: data.created_by,
        transaction: tx.logs,
        newVersion,
      });

      if (item_request_trail && item_request_trail.length > 0) {
        for (const data_item_request_trail of item_request_trail) {
          data_item_request_trail.item_request_id = result.unique_id;
          data_item_request_trail.created_by = data.created_by;
          const upsertCondition = await new ServicesItemRequestTrail(data_item_request_trail).upsert(tx);
        }
      }

      const find = await tx.item_request.findUnique({
        where: { unique_id: result.unique_id },
        include: config.includes,
      });

      return {
        success: true,
        message: find,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`item request error : Failed to upsert  ${error}`);
    }
  }

  // handle catalogue
  async handleCatalogue(uid, catalogueName, sn, brand_name, description, createdBy, type = "item", tx) {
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

      if (catalogueName) {
        const findItem = await CataloguesModel.findFirst({
          where: {
            AND: [
              {
                name: catalogueName,
              },
              {
                sn: sn,
              },
            ],
          },
        });

        if (findItem) {
          return findItem;
        }
      }
    } else {
      const findItem = await CataloguesModel.findFirst({
        where: {
          AND: [
            {
              name: catalogueName,
            },
            {
              sn: null,
            },
          ],
        },
      });

      if (findItem) {
        return findItem;
      }
    }

    if (description) {
      dataCatalogue = { ...dataCatalogue, description };
    }

    if (brand_name) {
      dataCatalogue = { ...dataCatalogue, brand_name };
    }

    const catalogue = new CatalogueExample(dataCatalogue);
    const find = await catalogue.get();

    if (!find || sn) {
      const upsert = await catalogue.upsert(tx);

      return upsert.message;
    } else {
      return find;
    }
  }

  // handle unit
  async handleUnit(unitId, unitName, createdBy, tx) {
    var find;

    if (unitId) {
      const cek = await tx.units.findUnique({
        where: {
          unique_id: unitId,
        },
      });

      find = cek ? cek : false;
    } else if (unitName) {
      const cek = await tx.units.findFirst({
        where: {
          name: unitName,
        },
      });

      find = cek ? cek : false;
    } else {
      find = false;
    }

    if (find) {
      return {
        unique_id: find.unique_id,
        name: find.name,
        version: find.version,
      };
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

  async delete(tx) {
    const modelItem = tx ? tx.item_request : model;
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await modelItem.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    const DeleteFiles = await HelperDeleteFiles("item_request", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
