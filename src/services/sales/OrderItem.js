import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import ps from "../../models/PrismaModel";
import OrderItemModel from "../../models/sales/OrderItemModel";
import { HandleLog } from "../Log";

const model = OrderItemModel;
const config = TableConfig["order_item"];

export class ServicesOrderItem {
  unique_id = "";
  order_id = "";
  catalogue_id = "";
  catalogue_version = 0;
  pricelist_id = "";
  pricelist_varian_name = "";
  pricelist_varian_value = "";
  uom = "";
  quantity = 0;
  price = 0;
  total_amount = 0;
  created_by = "";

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
      include: config.includes,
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

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    // Handle order
    if (this.order_id) {
      const findOrder = await tx.pricelist_item.findUnique({ where: { unique_id: this.order_id } });
      if (!findOrder) {
        throw new Error(`order with ID ${this.order_id} not found`);
      }
    }

    // Handle catalogue
    if (this.catalogue_id) {
      const findCatalogue = await tx.catalogues.findUnique({ where: { unique_id: this.catalogue_id } });
      if (!findCatalogue) {
        throw new Error(`catalogue with ID ${this.catalogue_id} not found`);
      }
      this.catalogue_version = +(this.catalogue_version || findCatalogue.version);
    }

    // Handle pricelist
    if (this.pricelist_id) {
      const findPricelist = await tx.pricelist_item.findUnique({ where: { unique_id: this.pricelist_id } });
      if (!findPricelist) {
        throw new Error(`pricelist with ID ${this.pricelist_id} not found`);
      }
      this.pricelist_varian_name = this.pricelist_varian_name || findPricelist.pricelist?.name;
      // this.pricelist_varian_value = this.pricelist_varian_value || findPricelist.pricelist.name
    }

    // upsert
    const result = await tx.order_item.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...this,
        created_at: generateDate,
        updated_at: generateDate,
      },
      include: config.includes,
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "order_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    return {
      success: true,
      message: result,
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
