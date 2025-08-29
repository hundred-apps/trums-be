import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import { ServiceContact } from "../Contact";
import { ServicesItemRequest } from "../ItemRequest";
import { HandleLog } from "../Log";
import { ServicesMaintenances } from "../maintenances_management/Maintenances";
import { ServicesOrders } from "../sales/Orders";

const model = InquiriesModel;
const config = TableConfig["inquiries"];

export class ServicesInquiries {
  unique_id = "";
  unique_code = "";
  date = 0;
  reference = "";
  reference_id = "";
  request_by_id = "";
  request_by_version = "";
  status = "";
  priority = "";
  description = "";
  catalogue_id = "";
  location_id = "";
  location_version = 0;
  catalogue_name = "";
  created_by = "";
  item_request = [];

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

  async processGet(existingData) {
    switch (existingData.reference) {
      case "internal": {
        let contacts = await new ServiceContact({ unique_id: existingData.reference_id });
        let find = await contacts.get();
        existingData.reference_data = find ?? null;
        break;
      }
      case "repair": {
        let maintenances = await new ServicesMaintenances({ unique_id: existingData.reference_id });
        let find = await maintenances.get();
        existingData.reference_data = find ?? null;
        break;
      }
      case "sales": {
        let orders = await new ServicesOrders({ unique_id: existingData.reference_id });
        let find = await orders.get();
        existingData.reference_data = find ?? null;
        break;
      }
      default:
        break;
    }

    return existingData;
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

    return await this.processGet(existingData);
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

    for (const data of get) {
      await this.processGet(data);
    }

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
    let { item_request, ...dataInquiries } = this;
    const newVersion = await HandleVersion(existingData);
    dataInquiries.version = +newVersion;

    if (!dataInquiries.unique_id) {
      const uid = await GenerateString();
      dataInquiries.unique_id = uid;
    }

    if (!dataInquiries.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INQUIRY");
      dataInquiries.unique_code = Ucode;
    }

    if (dataInquiries.request_by_id) {
      const FindRequest = await validateEntity(tx, "contacts", dataInquiries.request_by_id, "request (contact");
      dataInquiries.request_by_version = dataInquiries.request_by_version ?? FindRequest.version;
    }

    if (dataInquiries.location_id) {
      const FindLocation = await validateEntity(tx, "catalogues", dataInquiries.location_id, "location");
      dataInquiries.location_version = dataInquiries.location_version ?? FindLocation.version;
    }

    // const upsert = await ps.$transaction(async (tx) => {
    // Upsert inquiries
    let result = await tx.inquiries.upsert({
      where: { unique_id: dataInquiries.unique_id },
      update: { ...dataInquiries, updated_at: generateDate },
      create: { ...dataInquiries, created_at: generateDate, updated_at: generateDate },
    });

    if (!result) throw new Error(`Failed to upsert ${result}`);

    // handle item request
    if (item_request?.length >= 1) {
      for (const e of this.item_request) {
        e.inquiry_id = dataInquiries.unique_id;
        e.created_by = this.created_by;

        if (e.catalogue_name) {
          e.catalogue_name = e.catalogue_name;
        }

        if (e.unit_name) {
          e.unit_name = e.unit_name;
        }

        await new ServicesItemRequest(e).upsert(tx);
      }
    }

    // Insert log
    const logData = {
      dataLog: this,
      reference: "inquiries",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(logData).create(tx.logs);
    if (!log.success) throw new Error(log.message);

    const find = await tx.inquiries.findUnique({
      where: { unique_id: result.unique_id },
      include: config.includes,
    });
    // });

    return {
      success: true,
      message: find,
    };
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
