import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ps from "../../models/PrismaModel";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import { HandleLog } from "../Log";
import { ServiceOffers } from "../Offers";

const model = CanvassingVendorModel;
const config = TableConfig["canvassing_vendor"];

export class ServicesCanvassingVendor {
  unique_id = "";
  canvassing_item_id = "";
  offer_item_id = "";
  vendor_id = "";
  offer_item_version = 0;
  catalogue_id = "";
  quantity = 0;
  unit_price = 0;
  total_price = 0;
  is_warranty = false;
  warranty = 0;
  warranty_unit = "";
  discount = 0;
  discount_unit = "";
  delivery_time = 0;
  delivery_unit_time = "";
  delivery_cost = 0;
  sourcing_document = "";
  addtional_information = "";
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

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // vendor
      if (this.vendor_id) {
        const findVendor = await validateEntity(tx, "contacts", this.vendor_id, "vendor (contact)");
      }

      // catalogue
      if (this.catalogue_id) {
        const findCatalogue = await validateEntity(tx, "catalogues", this.catalogue_id, "catalogue");
      }

      // offer
      var findOfferItem;
      if (this.offer_item_id) {
        findOfferItem = await tx.offers_item_vendor.findUnique({ where: { unique_id: this.offer_item_id } });
        if (findOfferItem) this.offer_item_id = findOfferItem.offer_id;
      }

      const dataOffer = {
        ...(this.offer_item_id && { unique_id: this.offer_item_id }),
        ...(this.sourcing_document && { sourcing_document: this.sourcing_document }),
        ...(this.discount && { discount: this.discount }),
        ...(this.discount_unit && { discount_unit: this.discount_unit }),
        ...(this.warranty && { warranty: this.warranty }),
        ...(this.warranty_unit && { warranty_unit: this.warranty_unit }),
        ...(this.delivery_time && { delivery_time: this.delivery_time }),
        ...(this.delivery_unit_time && { delivery_unit_time: this.delivery_unit_time }),
        ...(this.delivery_cost && { delivery_cost: this.delivery_cost }),
        ...(this.addtional_information && { notes: this.addtional_information }),
        contact_id: this.vendor_id,
        type: "in",
        created_by: this.created_by,
        ...(this.date && { date: generateDate }),
        offer_item_vendor: [
          {
            ...(findOfferItem && { unique_id: findOfferItem.unique_id }),
            catalogue_id: this.catalogue_id,
            ...(this.date && { date: generateDate }),
            ...(this.quantity && { quantity: this.quantity }),
            ...(this.unit_price && { price: this.unit_price }),
            ...(this.discount && { discount: this.discount }),
            ...(this.discount_unit && { discount_unit: this.discount_unit }),
            ...(this.warranty && { warranty: this.warranty }),
            ...(this.warranty_unit && { warranty_unit: this.warranty_unit }),
          },
        ],
      };

      const upsertOffer = await new ServiceOffers(dataOffer).upsert(tx);
      // offer end

      // upsert
      const result = await tx.canvassing_vendor.upsert({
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
        include: config.includes,
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: this,
        reference: "canvassing_vendor",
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
