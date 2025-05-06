import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import OffersModel from "../models/OffersModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import { ServiceOfferItemVendor } from "./OfferItemVendor";

const model = OffersModel;

export class ServiceOffers {
  unique_id = "";
  contact_id = "";
  sourcing_number = "";
  sourcing_document = "";
  warranty = 0;
  warranty_unit = "";
  discount = 0;
  discount_unit = "";
  delivery_time = 0;
  delivery_unit_time = "";
  delivery_cost = 0;
  order_deadline = 0;
  type = "";
  version = 0;
  created_by = "";
  offer_item_vendor = [];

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
        offer_item_vendor: true,
        contact: true,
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
        offer_item_vendor: true,
        contact: true,
      },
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
    const { offer_item_vendor, ...dataOffers } = this;
    dataOffers.version = +newVersion;

    if (!existingData) {
      if (this.contact_id) throw new Error(`offer error : contact_id harus di isi`);
      if (this.type) throw new Error(`offer error : type harus di isi`);
    }

    if (!dataOffers.unique_id) {
      const generateId = await GenerateString();
      dataOffers.unique_id = generateId;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert inquiries
      const result = await tx.offers.upsert({
        where: {
          unique_id: dataOffers.unique_id,
        },
        update: {
          ...dataOffers,
          updated_at: generateDate,
        },
        create: {
          ...dataOffers,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });
      if (!result) throw new Error(`Failed to upsert  ${result}`);

      if (offer_item_vendor) {
        for (const dataItemVendor of offer_item_vendor) {
          dataItemVendor.offer_id = result.unique_id;
          dataItemVendor.created_by = result.created_by;

          const ItemVendor = await new ServiceOfferItemVendor(dataItemVendor);
          await ItemVendor.upsert(tx);
        }
      }

      // insert log
      const dataLog = {
        dataLog: dataOffers,
        reference: "offers",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataOffers.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return tx.offers.findUnique({
        where: {
          unique_id: result.unique_id,
        },
        include: {
          offer_item_vendor: true,
          contact: true,
        },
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
