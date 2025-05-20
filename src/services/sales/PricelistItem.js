import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import ps from "../../models/PrismaModel";
import PricelistItemModel from "../../models/sales/PricelistItemModel";
import { HandleLog } from "../Log";
import { ServicesPricelistPromo } from "./PricelistPromo";
import { ServicesPricelistVariant } from "./PricelistVariant";

const model = PricelistItemModel;

export class ServicePricelistItem {
  unique_id = "";
  pricelist_id = "";
  inventory_id = "";
  inventory_version = 0;
  selling_price = 0;
  stok = 0;
  starting_date = 0;
  created_by = "";
  pricelist_variant = [];
  pricelist_promo = {};

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        inventories: true,
        invoice_item: true,
        order_item: true,
        pricelist: true,
        pricelist_variant: true,
        people: true,
      },
    });
    return !existingData ? false : existingData;
  }

  async getInventoryId() {
    if (!this.inventory_id) return false;

    const existingData = await model.findFirst({
      where: {
        inventory_id: {
          in: [this.inventory_id],
        },
      },
      include: {
        inventories: true,
        invoice_item: true,
        order_item: true,
        pricelist: true,
        pricelist_variant: true,
        people: true,
      },
    });
    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        inventories: true,
        invoice_item: true,
        order_item: true,
        pricelist: true,
        pricelist_variant: true,
        people: true,
      },
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { pricelist_variant, pricelist_promo, ...dataItem } = this;
    dataItem.version = +newVersion;

    if (!existingData) {
      if (!dataItem.starting_date) dataItem.starting_date = generateDate;
      if (!dataItem.inventory_id) throw new Error(`price list item error : inventory id harus di isi`);
      if (!dataItem.pricelist_id) throw new Error(`price list item error : pricelist id harus di isi`);
    }

    if (!dataItem.unique_id) {
      const generateId = await GenerateString();
      dataItem.unique_id = generateId;
    }

    console.log(dataItem);

    const result = await tx.pricelist_item.upsert({
      where: { unique_id: dataItem.unique_id },
      update: { ...dataItem, updated_at: generateDate },
      create: { ...dataItem, created_at: generateDate, updated_at: generateDate },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    if (pricelist_variant?.length >= 1) {
      for (const dataVariant of pricelist_variant) {
        dataVariant.pricelist_item_id = result.unique_id;
        dataVariant.created_by = dataItem.created_by;

        const variant = await new ServicesPricelistVariant(dataVariant);
        await variant.upsert(tx);
      }
    }

    if (pricelist_promo?.length >= 1) {
      pricelist_promo.item_id = await result.unique_id;
      pricelist_promo.created_by = dataItem.created_by;
      const UpsertPromo = await new ServicesPricelistPromo(pricelist_promo).upsert(tx);

      if (!UpsertPromo.success) throw new Error(`pricelist promo error : ${UpsertPromo.message}`);
    }

    const dataLog = {
      dataLog: dataItem,
      reference: "pricelist_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: dataItem.created_by,
      version: +newVersion,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    const find = await tx.pricelist_item.findUnique({
      where: {
        unique_id: result.unique_id,
      },
      include: {
        inventories: true,
        invoice_item: true,
        order_item: true,
        pricelist: true,
        pricelist_variant: true,
      },
    });

    return { success: true, message: find };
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
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
