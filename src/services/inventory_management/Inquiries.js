import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import ps from "../../models/PrismaModel";
import { CatalogueExample } from "../Catalogues";
import { ServicesItemRequest } from "../ItemRequest";
import { HandleLog } from "../Log";

const model = InquiriesModel;

export class ServicesInquiries {
  unique_id = "";
  unique_code = "";
  date = 0;
  reference = "";
  reference_id = "";
  status = "";
  priority = "";
  description = "";
  catalogue_id = "";
  catalogue_name = "";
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        item_request: true,
        people: true,
        contact: true,
        maintenances: true,
        orders: true,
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
        item_request: true,
        people: true,
        contact: true,
        maintenances: true,
        orders: true,
      },
    });

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    if (!existingData || !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INQUIRY");
      this.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      const uid = await GenerateString();
      var dataItemRequest = {
        inquiry_id: this.unique_id,
        unique_id: uid,
        catalogue_name: this.catalogue_name ?? null,
        created_by: this.created_by,
      };

      if (!this.catalogue_id) {
        const uid = await GenerateString();
        dataItemRequest = {
          ...dataItemRequest,
          catalogue_id: uid,
        };
      } else {
        dataItemRequest = {
          ...dataItemRequest,
          catalogue_id: this.catalogue_id,
        };
      }

      delete this.catalogue_id;
      delete this.catalogue_name;

      // insert inquiries
      var result = await tx.inquiries.upsert({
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
          item_request: true,
          people: true,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }
      if (dataItemRequest.catalogue_name) {
        const item_request = await new ServicesItemRequest(dataItemRequest);
        const create_item_request = await item_request.upsert(tx);
      }

      // handle item_request end

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "inquiries",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      result = await tx.inquiries.findUnique({
        where: {
          unique_id: result.unique_id,
        },
        include: {
          item_request: true,
          people: true,
        },
      });

      return result;
    });

    return {
      success: true,
      message: upsert,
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
