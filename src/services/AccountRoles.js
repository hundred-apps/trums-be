import TableConfig from "../config/TableConfig";
import { findReferenceAccountMapping } from "../helper/HelperAccountMapping";
import cleanObject from "../libs/CleanObject";
import { generateAccountRoleCode, GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import AccountRoleModel from "../models/AccountRoleModel";
import AddressModel from "../models/AddressModel";
import ContactModel from "../models/ContactModel";
import ps from "../models/PrismaModel";
import { ServiceContact } from "./Contact";
import { ServiceCoordinates } from "./Coordinates";
import { HandleLog } from "./Log";

const model = AccountRoleModel;
const config = TableConfig["account_roles"];

export class ServiceAccountRole {
  unique_id = "";
  unique_code = "";
  name = "";

  created_by = "";
  version = 0;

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

    if (!existingData) {
      return false;
    }

    if (existingData.account_mappings.length > 0) {
      for (const mapping of existingData.account_mappings) {
        await findReferenceAccountMapping(mapping);
      }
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

    // if (get?.length >= 1) {
    //   for (const e of get) {

    //   }
    // }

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

    if (!existingData) {
      if (!this.name) throw new Error(`name harus di isi`);

      this.unique_code = await generateAccountRoleCode(tx);
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    // upsert
    const result = await tx.account_roles.upsert({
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
    });

    if (!result) throw new Error(`Failed to upsert  ${result}`);

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "account_roles",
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

  // handle contact
  async handleContact(ContactName, createdBy, tx) {
    const find = await ContactModel.findMany();
    const existingContact = find.find((e) => e.name?.trim().toLowerCase() === ContactName?.trim().toLowerCase());

    if (existingContact) {
      return existingContact;
    } else {
      const dataContact = {
        name: ContactName,
        created_by: createdBy,
      };

      const contact = new ServiceContact(dataContact);
      const result = await contact.upsert(tx);

      return result.message;
    }
  }

  async GetContact() {
    const contact = new ServiceContact({ unique_id: this.contact_id });
    const find = await contact.get();

    if (!find) {
      return false;
    }

    return find;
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
