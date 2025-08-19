import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ps from "../../models/PrismaModel";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import { HandleLog } from "../Log";
import { ServiceOffers } from "../Offers";
import { ServicesCanvassingVendorTax } from "./CanvassingVendorTax";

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
  canvassing_vendor_tax = [];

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
    const { canvassing_vendor_tax, ...data } = await this;
    data.version = +newVersion;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // vendor
      if (data.vendor_id) {
        const findVendor = await validateEntity(tx, "contacts", data.vendor_id, "vendor (contact)");
      }

      // catalogue
      if (data.catalogue_id) {
        const findCatalogue = await validateEntity(tx, "catalogues", data.catalogue_id, "catalogue");
      }

      // offer
      var findOfferItem;
      if (data.offer_item_id) {
        findOfferItem = await tx.offers_item_vendor.findUnique({ where: { unique_id: data.offer_item_id } });
        if (findOfferItem) data.offer_item_id = findOfferItem.offer_id;
      }

      const dataOffer = {
        ...(data.offer_item_id && { unique_id: data.offer_item_id }),
        ...(data.sourcing_document && { sourcing_document: data.sourcing_document }),
        ...(data.discount && { discount: data.discount }),
        ...(data.discount_unit && { discount_unit: data.discount_unit }),
        ...(data.warranty && { warranty: data.warranty }),
        ...(data.warranty_unit && { warranty_unit: data.warranty_unit }),
        ...(data.delivery_time && { delivery_time: data.delivery_time }),
        ...(data.delivery_unit_time && { delivery_unit_time: data.delivery_unit_time }),
        ...(data.delivery_cost && { delivery_cost: data.delivery_cost }),
        ...(data.addtional_information && { notes: data.addtional_information }),
        contact_id: data.vendor_id,
        type: "in",
        created_by: data.created_by,
        ...(data.date && { date: generateDate }),
        offer_item_vendor: [
          {
            ...(findOfferItem && { unique_id: findOfferItem.unique_id }),
            catalogue_id: data.catalogue_id,
            ...(data.date && { date: generateDate }),
            ...(data.quantity && { quantity: data.quantity }),
            ...(data.unit_price && { price: data.unit_price }),
            ...(data.discount && { discount: data.discount }),
            ...(data.discount_unit && { discount_unit: data.discount_unit }),
            ...(data.warranty && { warranty: data.warranty }),
            ...(data.warranty_unit && { warranty_unit: data.warranty_unit }),
          },
        ],
      };

      const upsertOffer = await new ServiceOffers(dataOffer).upsert(tx);
      // offer end

      // upsert
      const result = await tx.canvassing_vendor.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle canvassing vendor tax
      if (canvassing_vendor_tax && canvassing_vendor_tax.length > 0) {
        for (const vendor_tax of canvassing_vendor_tax) {
          vendor_tax.canvassing_vendor_id = result.unique_id;
          vendor_tax.created_by = data.created_by;

          const upsertVendorTax = await new ServicesCanvassingVendorTax(vendor_tax).upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "canvassing_vendor",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return await tx.canvassing_vendor.findUnique({
        where: {
          unique_id: data.unique_id,
        },
        include: config.includes,
      });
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
