import TableConfig from "../../config/TableConfig";
import { HelperDeliveries } from "../../helper/HelperDeliveries";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ps from "../../models/PrismaModel";
import DeliveriesModel from "../../models/scm/DeliveriesModel";
import { CatalogueExample } from "../Catalogues";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesDeliveryItem } from "./DeliveryItem";

const model = DeliveriesModel;
const config = TableConfig["deliveries"];

export class ServicesDeliveries {
  unique_id = "";
  unique_code = "";
  to = "";
  to_name = "";
  to_version = "";
  address_id = "";
  address_version = "";
  reference_from = "";
  reference_to = "";
  status = "";
  scheduled_date = 0;
  source_document = "";
  created_by = "";
  delivery_items = [];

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

    await HelperDeliveries(existingData);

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

    if (get.length > 0) {
      for (const element of get) {
        await HelperDeliveries(element);
      }
    }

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
    const { delivery_items, ...dataWithoutItem } = this;
    const newVersion = await HandleVersion(existingData);
    dataWithoutItem.version = +newVersion;

    if (!existingData) {
      if (!this.address_id) throw new Error(`deliveries error : address_id harus di isi`);
    }

    if (!dataWithoutItem.unique_id) {
      const uid = await GenerateString();
      dataWithoutItem.unique_id = uid;
    }

    if (!dataWithoutItem.unique_code && !existingData.unique_code) {
      const Ucode = await generatePricetagCode(tx.deliveries, `DEL/TMP`.toUpperCase());
      dataWithoutItem.unique_code = Ucode;
    }

    if (!existingData) {
      // handle to (contact)
      if (this.to && this.reference_to === "contact") {
        const findContact = await validateEntity(tx, "contacts", this.to, "contact");
        if (findContact) {
          this.to_name = this.to_name ? this.to_name : findContact.name;
          this.to_version = this.to_version ? +this.to_version : +findContact.version;
        }
      } else if (this.to && this.reference_to === "catalogue") {
        const findCatalogues = await validateEntity(tx, "catalogues", this.to, "catalogues");
        if (findCatalogues) {
          this.to_name = this.to_name ? this.to_name : findCatalogues.name;
          this.to_version = this.to_version ? +this.to_version : +findCatalogues.version;
        }
      }

      // handle address
      if (this.address_id) {
        const findAddress = await validateEntity(tx, "address", this.address_id, "address");
        if (findAddress) {
          this.address_version = this.address_version ? +this.address_version : +findAddress.version;
        }
      }
    }

    // const upsert = await ps.$transaction(async (tx) => {
    // insert inspections
    const result = await tx.deliveries.upsert({
      where: {
        unique_id: dataWithoutItem.unique_id,
      },
      update: {
        ...dataWithoutItem,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...dataWithoutItem,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert ${result}`);
    }

    // handle delivery items
    if (delivery_items?.length >= 1) {
      for (const e of this.delivery_items) {
        e.delivery_id = dataWithoutItem.unique_id;
        e.created_by = dataWithoutItem.created_by;

        await new ServicesDeliveryItem(e).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: dataWithoutItem,
      reference: "deliveries",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: dataWithoutItem.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.deliveries.findUnique({
      where: {
        unique_id: result.unique_id,
      },
      include: config.includes,
    });

    // });

    return {
      success: true,
      message: find,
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
