import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import ps from "../../models/PrismaModel";
import CanvassingModel from "../../models/scm/CanvassingModel";
import { HandleLog } from "../Log";
import { ServicesCanvassingItem } from "./CanvassingItem";

const model = CanvassingModel;

export class ServicesCanvassing {
  unique_id = "";
  unique_code = "";
  source_document = "";
  description = "";
  status = "";
  version = 0;
  created_by = "";
  canvassing_item = [];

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
        canvassing_item: true,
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
        canvassing_item: true,
      },
    });

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert() {
    const newVersion = await this.#newVersion();
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const { canvassing_item, ...dataWithOutItem } = this;

    if (!dataWithOutItem.unique_id) {
      const uid = await GenerateString();
      dataWithOutItem.unique_id = uid;
    }

    if (!dataWithOutItem.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("CANVASSING");
      dataWithOutItem.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert inquiries
      const result = await tx.canvassing.upsert({
        where: {
          unique_id: dataWithOutItem.unique_id,
        },
        update: {
          ...dataWithOutItem,
          updated_at: generateDate,
          version: +newVersion,
        },
        create: {
          ...dataWithOutItem,
          created_at: generateDate,
          updated_at: generateDate,
          version: +newVersion,
        },
        include: {
          canvassing_item: true,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle canvassing items
      if (canvassing_item?.length >= 1) {
        for (const e of canvassing_item) {
          e.canvassing_id = dataWithOutItem.unique_id;
          e.created_by = dataWithOutItem.created_by;

          await new ServicesCanvassingItem(e).upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: dataWithOutItem,
        reference: "canvassing",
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
