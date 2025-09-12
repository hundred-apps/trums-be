import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import OffersModel from "../models/OffersModel";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import { ServiceOfferItemVendor } from "./OfferItemVendor";
import { DeleteFiles } from "../libs/DeleteFiles";
import { CatalogueExample } from "./Catalogues";
import TableConfig from "../config/TableConfig";
import { ServicesFiles } from "./Files";
import { HelperDeleteFiles, HelperGetFiles } from "../helper/HelperFiles";
import { validateEntity } from "../libs/ValidityEntity";

const model = OffersModel;
const config = TableConfig["offers"];

export class ServiceOffers {
  unique_id = "";
  contact_id = "";
  contact_version = 0;
  sourcing_number = "";
  sourcing_document = "";
  unit_number = "";
  warranty = 0;
  warranty_unit = "";
  discount = 0;
  discount_unit = "";
  delivery_time = 0;
  delivery_unit_time = "";
  delivery_cost = 0;
  order_deadline = 0;
  type = "";
  date = 0;
  notes = "";
  version = 0;
  created_by = "";
  location_id = "";
  location_version = 0;
  offer_item_vendor = [];
  files = [];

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

    if (existingData) {
      const findFiles = await HelperGetFiles("offers", existingData.unique_id);
      existingData.files = findFiles;
      return existingData;
    } else {
      return false;
    }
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

    const enrichedData = [];
    for (const item of get) {
      const findFiles = await HelperGetFiles("offers", item.unique_id);
      item.files = findFiles;
      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    let savedFiles = [];
    const { offer_item_vendor, files, ...dataOffers } = this;
    dataOffers.version = +newVersion;

    // simpan path untuk rollback jika error
    savedFiles = files;

    if (!existingData) {
      if (!this.contact_id) throw new Error(`offer error : contact_id harus di isi`);
      if (!this.type) throw new Error(`offer error : type harus di isi`);
    }

    if (dataOffers.contact_version) dataOffers.contact_version = +dataOffers.contact_version;
    if (dataOffers.warranty) dataOffers.warranty = +dataOffers.warranty;
    if (dataOffers.date) dataOffers.date = +dataOffers.date;
    if (dataOffers.discount) dataOffers.discount = +dataOffers.discount;
    if (dataOffers.delivery_time) dataOffers.delivery_time = +dataOffers.delivery_time;
    if (dataOffers.delivery_cost) dataOffers.delivery_cost = +dataOffers.delivery_cost;
    if (dataOffers.order_deadline) dataOffers.order_deadline = +dataOffers.order_deadline;

    if (!dataOffers.unique_id) {
      const generateId = await GenerateString();
      dataOffers.unique_id = generateId;
    }

    if (this.contact_id) {
      const findContact = await validateEntity(tx, "contacts", this.contact_id, "contact");
      if (findContact) this.contact_version = this.contact_version ? +this.contact_version : findContact.version;
    }

    if (this.location_id) {
      const findLocation = await validateEntity(tx, "catalogues", this.location_id, "location");
      if (findLocation) this.location_version = this.location_version ? +this.location_version : findLocation.version;
    }

    try {
      // upsert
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

      // handle files
      if (files?.length >= 1) {
        for (const dataFIles of files) {
          const data = {
            reference: "offers",
            reference_id: result.unique_id,
            filename: dataFIles.filename,
            filename_original: dataFIles.originalname,
            mime_type: dataFIles.mimetype,
            image_path: "/files",
          };

          const FilesCreate = await new ServicesFiles(data).upsert(tx);
        }
      }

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

      const find = await tx.offers.findUnique({
        where: {
          unique_id: result.unique_id,
        },
        include: config.includes,
      });

      const findFiles = await HelperGetFiles("offers", find.unique_id, tx);
      find.files = findFiles;

      return {
        success: true,
        message: find,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`offers error : Failed to upsert  ${error}`);
    }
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

    const DeleteFiles = await HelperDeleteFiles("offers", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
