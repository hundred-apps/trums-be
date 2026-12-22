import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { withTransaction } from "../../models/PrismaModel";
import PricelistVariantTypeModel from "../../models/sales/PricelistVariantTypeModel";
import { HandleLog } from "../Log";
import { ServicesPricelistVariant } from "./PricelistVariant";

const model = PricelistVariantTypeModel;

export class ServicesPricelistVariantType {
  unique_id = "";
  variant_name = "";
  description = "";
  created_by = "";
  pricelist_variant = [];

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
        people: true,
        pricelist_variant: true,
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
        people: true,
        pricelist_variant: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { pricelist_variant, ...dataVariantType } = this;

    dataVariantType.version = +newVersion;

    if (!existingData) {
      if (!dataVariantType.variant_name) throw new Error(`variant name harus di isi `);
    }

    if (!dataVariantType.unique_id) {
      const generateId = await GenerateString();
      dataVariantType.unique_id = generateId;
    }

    const upsert = await withTransaction(transaction, async (tx) => {
      // upsert
      const result = await tx.pricelist_variant_type.upsert({
        where: {
          unique_id: dataVariantType.unique_id,
        },
        update: {
          ...dataVariantType,
          updated_at: generateDate,
          created_by: undefined,
        },
        create: {
          ...dataVariantType,
          created_at: generateDate,
          updated_at: generateDate,
        },
        include: {
          people: true,
          pricelist_variant: true,
        },
      });

      if (!result) throw new Error(`Failed to upsert  ${result}`);

      if (pricelist_variant.length >= 1) {
        for (const dataVariant of pricelist_variant) {
          dataVariant.pricelist_variant_type_id = result.unique_id;
          dataVariant.created_by = dataVariantType.created_by;
          const variant = await new ServicesPricelistVariant(dataVariant);
          await variant.upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: dataVariantType,
        reference: "pricelist_variant_type",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataVariantType.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      const find = await tx.pricelist_variant_type.findUnique({
        where: {
          unique_id: result.unique_id,
        },
        include: {
          pricelist_variant: true,
          people: true,
        },
      });

      return find;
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
