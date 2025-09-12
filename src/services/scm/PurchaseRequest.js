import TableConfig from "../../config/TableConfig";
import { HelperDeleteFiles, HelperGetFiles } from "../../helper/HelperFiles";
import { HelperGetTrails, HelperItemRequestTrail } from "../../helper/HelperItemRequestTrail";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import PurchaseRequestModel from "../../models/scm/PurchaseRequestModel";
import { ServicesFiles } from "../Files";
import { HandleLog } from "../Log";
import { ServicePurchaseRequestItems } from "./PurchaseRequestItems";

const model = PurchaseRequestModel;
const config = TableConfig["purchase_request"];

export class ServicePurchaseRequest {
  unique_id = "";
  unique_code = "";
  source_document = "";
  requester_id = "";
  requester_version = 0;
  status = "";
  note = "";
  version = 1;
  created_by = "";
  // purchase_request_items = [];
  files = [];
  item_request_trail = [];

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
      const findFiles = await HelperGetFiles("purchase_request", existingData.unique_id);
      existingData.files = findFiles;

      const findItemRequestTrail = await HelperGetTrails("pr", existingData);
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

    const enrichedData = [];
    for (const item of get) {
      const findFiles = await HelperGetFiles("purchase_request", item.unique_id);
      item.files = findFiles;

      const findItemRequestTrail = await HelperGetTrails("pr", item);

      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async upsert(tx) {
    let savedFiles = [];
    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      const { purchase_request_items, files, item_request_trail, ...data } = this;
      data.version = +newVersion;

      // simpan path untuk rollback jika error
      savedFiles = files;

      if (data.requester_version) data.requester_version = +data.requester_version;

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (!data.unique_code && !existingData.unique_code) {
        const Ucode = await GenerateUniqueCode("PR");
        data.unique_code = Ucode;
      }

      if (data.requester_id) {
        const findRequester = await validateEntity(tx, "contacts", data.requester_id, "requester (contacts)");
        data.requester_version = data.requester_version ? +data.requester_version : +findRequester.version;
      }

      // upsert
      const result = await tx.purchase_request.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          version: newVersion,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
          version: newVersion,
        },
        include: config.includes,
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle file
      if (files?.length >= 1) {
        for (const dataFIles of files) {
          const data = {
            reference: "purchase_request",
            reference_id: result.unique_id,
            filename: dataFIles.filename,
            filename_original: dataFIles.originalname,
            mime_type: dataFIles.mimetype,
            image_path: "/files",
          };

          const FilesCreate = await new ServicesFiles(data).upsert(tx);
        }
      }

      // handle items
      // if (purchase_request_items && purchase_request_items?.length >= 1) {
      //   for (const e of this.purchase_request_items) {
      //     e.purchase_request_id = data.unique_id;
      //     e.created_by = data.created_by;

      //     await new ServicePurchaseRequestItems(e).upsert(tx);
      //   }
      // }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "purchase_request",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      // handle items request trail
      if (item_request_trail && item_request_trail?.length >= 1) {
        const test = await HelperItemRequestTrail(tx, item_request_trail, "pr", data);
      }

      const find = await tx.purchase_request.findUnique({
        where: { unique_id: data.unique_id },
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

      throw new Error(`purchase request error : Failed to upsert  ${error}`);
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

    const DeleteFiles = await HelperDeleteFiles("purchase_request", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
