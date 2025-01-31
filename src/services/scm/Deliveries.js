import { GenerateDate, GenerateUniqueCode } from "../../libs/HandleGenerate";
import ps from "../../models/PrismaModel";
import DeliveriesModel from "../../models/scm/DeliveriesModel";
import { HandleLog } from "../Log";

const model = DeliveriesModel;

export class ServicesDeliveries {
  unique_id = "";
  unique_code = "";
  to = "";
  to_name = "";
  to_version = "";
  address_id = "";
  address_version = "";
  status = "";
  scheduled_date = 0;
  source_document = "";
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
        people: true,
        address: true,
        delivery_item: true,
        people_to: true,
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
        people: true,
        address: true,
        delivery_item: true,
        people_to: true,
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
      // Gunakan padStart untuk menambahkan angka nol di depan jika diperlukan
      const uCode = await GenerateUniqueCode("DELIVERY");

      this.unique_code = uCode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert inspections
      const result = await tx.deliveries.upsert({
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

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "deliveries",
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
