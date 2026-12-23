import TableConfig from "../../config/TableConfig";
import { GetReferenceCanvassing } from "../../helper/HelperCanvassing";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import CanvassingItemModel from "../../models/scm/CanvassingItemModel";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";
import { ServicesCanvassingVendor } from "./CanvassingVendor";

const model = CanvassingItemModel;
const config = TableConfig["canvassing_item"];

export class ServicesCanvassingItem {
  unique_id = "";
  canvassing_id = "";
  canvassing_version = 0;
  item_request_trail_id = "";
  item_request_trail_version = 0;
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  unit_id = "";
  unit_name = "";
  unit_selling_price = 0;
  unit_version = 0;
  quantity = 0;
  total_selling_price = 0;
  type_item = "";
  equivalent_id = "";

  reference = "";
  reference_id = "";

  created_by = "";
  canvassing_vendor = [];
  reference_transaction = [];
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

    if (existingData) {
      const findFiles = await HelperGetFiles("canvassing_item", existingData.unique_id);
      existingData.files = findFiles;
      await HelperGetTransactionRef("canvassing_item", existingData);
      await GetReferenceCanvassing(existingData);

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

    for (const e of get) {
      const findFiles = await HelperGetFiles("canvassing_item", e.unique_id);
      e.files = findFiles;

      await await HelperGetTransactionRef("canvassing_item", get);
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
    const { canvassing_vendor, reference_transaction, files, type_file, ...data } = this;
    data.version = +newVersion;

    savedFiles = files;
    try {
      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "canvassing_item", hapusData, ["canvassing_vendor"]);

        if (hapus.success) {
          return {
            success: true,
            action: "delete",
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (data.quantity) data.quantity = +data.quantity;
      if (data.unit_selling_price) data.unit_selling_price = +data.unit_selling_price;
      if (data.canvassing_version) data.canvassing_version = +data.canvassing_version;
      if (data.item_request_trail_version) data.item_request_trail_version = +data.item_request_trail_version;
      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.total_selling_price) data.total_selling_price = +data.total_selling_price;

      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (!existingData) {
        // handle canvassing
        if (data.canvassing_id) {
          const findCanvassing = await validateEntity(
            tx,
            "canvassing",
            data.canvassing_id,
            "canvassing item error : canvassing_id",
          );
          if (findCanvassing)
            data.canvassing_version = data.canvassing_version ? +data.canvassing_version : findCanvassing.version;
        }

        if (data.equivalent_id) {
          const findEquivalent = await validateEntity(
            tx,
            "canvassing_item",
            data.equivalent_id,
            "canvassing item error : canvassing_item",
          );
        }

        // handle item request
        if (data.item_request_trail_id) {
          const FindItemRequestTrail = await validateEntity(
            tx,
            "item_request_trail",
            data.item_request_trail_id,
            "item request trail",
          );
          if (FindItemRequestTrail)
            data.item_request_trail_version = data.item_request_trail_version
              ? +data.item_request_trail_version
              : FindItemRequestTrail.version;
        }

        // handle reference
        if (data.reference) {
          if (data.reference_id) {
            const findReference = await validateEntity(tx, "purchase_order_item", data.reference_id, "so item");
          }
        }
      }

      let UpsertCatalogue = await HelperCatalogue(tx, data);
      // unit
      let UpsertUnit = await HelperUnit(tx, data);

      // upsert
      const result = await tx.canvassing_item.upsert({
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
        include: config.includes,
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "canvassing_item", type_file);

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, data, "canvassing_item");

      // handle canvassing vendor
      if (canvassing_vendor && canvassing_vendor.length > 0) {
        for (const vendor of canvassing_vendor) {
          vendor.canvassing_item_id = await result?.unique_id;

          vendor.created_by = await data.created_by;

          const upsertVendorCanvassing = await new ServicesCanvassingVendor(vendor).upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "canvassing_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog?.success) {
        throw new Error(insertLog.message);
      }

      const find = await tx.canvassing_item.findUnique({
        where: { unique_id: data.unique_id },
        include: config.includes,
      });

      return {
        success: true,
        action: existingData ? "update" : "add",
        message: find,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`canvassing item error : Failed to upsert  ${error}`);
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
    const modelItem = tx ? tx.canvassing_item : model;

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

    const DeleteFiles = await HelperDeleteFiles("canvassing_item", find.unique_id, tx);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
