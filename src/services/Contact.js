import TableConfig from "../config/TableConfig";
import { getInvoicePaymentDuration, UpsertContactPic } from "../helper/HelperContact";
import { HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import ContactModel from "../models/ContactModel";
import ps from "../models/PrismaModel";
import { ServiceAddress } from "./Address";
import { HandleLog } from "./Log";

const model = ContactModel;
const config = TableConfig["contacts"];

export class ServiceContact {
  unique_id = "";
  unique_code = "";
  ownership = false;
  is_personal = false;
  is_company = false;
  internal_id = "";

  is_vendor_new = false;
  is_customer_new = false;
  vendor_note = "";
  customer_note = "";

  name = "";
  email = "";
  phone = "";
  tax_id = "";
  website = "";
  title = "";
  parent_id = "";
  parent_version = 0;
  created_by = "";
  address = [];
  children = [];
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
      existingData.position = existingData?.people_internal?.position?.name || null;
      delete existingData?.people_internal;

      const findFiles = await HelperGetFiles("contacts", existingData.unique_id);
      existingData.files = findFiles;

      const paymentDuration = await getInvoicePaymentDuration(existingData);
    } else {
      return false;
    }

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
      include: config.includes,
    });

    if (get?.length >= 1) {
      for (const e of get) {
        const findFiles = await HelperGetFiles("contacts", e.unique_id);
        e.files = findFiles;

        e.position = e.people_internal?.position?.name ?? null;
        delete e?.people_internal;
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
    const newVersion = await HandleVersion(existingData);
    const { address, children, files, ...data } = this;
    data.version = +newVersion;
    let savedFiles = [];
    savedFiles = files;

    try {
      if (!data.unique_id) {
        const uid = await GenerateString();
        data.unique_id = uid;
      }

      if (data.ownership) data.ownership = JSON.parse(data.ownership);
      if (data.is_personal) data.is_personal = JSON.parse(data.is_personal);
      if (data.is_company) data.is_company = JSON.parse(data.is_company);
      if (data.is_vendor_new) data.is_vendor_new = JSON.parse(data.is_vendor_new);
      if (data.is_customer_new) data.is_customer_new = JSON.parse(data.is_customer_new);
      if (data.parent_version) data.parent_version = +data.parent_version;

      // if (!data.unique_code && !existingData.unique_code) {
      //   const Ucode = await generatePricetagCode(tx.contacts, `CNT/TMP`.toUpperCase());
      //   data.unique_code = Ucode;
      // }

      if (!data.unique_code && !existingData.unique_code) {
        const Ucode = await GenerateUniqueCode("CNT");
        data.unique_code = Ucode;
      }

      // parent
      if (!existingData && data.parent_id) {
        const FindParent = await validateEntity(tx, "contacts", data.parent_id, "contact error : parent_id");
        data.parent_version = data.parent_version ? +data.parent_version : FindParent.version;
      }

      // upsert
      const result = await tx.contacts.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          created_by: undefined,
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

      // handle contact
      if (address && address.length > 0) {
        for (const element of address) {
          element.contact_id = result.unique_id;
          element.contact_name = result.name;
          element.contact_version = result.version;
          element.created_by = result.created_by;

          const upsertAddress = await new ServiceAddress(element).upsert(tx);
        }
      }

      if (children && children.length > 0) {
        for (const element of children) {
          element.parent_id = result.unique_id;
          if (!element.unique_id) element.created_by = data.created_by;

          const resultPic = await UpsertContactPic(tx, element);

          if (!resultPic.success) throw new Error("upsert PIC error ");
        }
      }

      if (files) {
        for (const e of files) {
          const createFiles = await HelperInsertFiles(tx, [e], result, "contacts", e.type);
        }
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "contacts",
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

      const find = await tx.contacts.findUnique({ where: { unique_id: result.unique_id }, include: config.includes });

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

      throw new Error(`contact error : Failed to upsert  ${error}`);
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

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
