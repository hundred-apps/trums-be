import TableConfig from "../config/TableConfig";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import AddressModel from "../models/AddressModel";
import ContactModel from "../models/ContactModel";
import ps from "../models/PrismaModel";
import { ServiceContact } from "./Contact";
import { ServiceCoordinates } from "./Coordinates";
import { HandleLog } from "./Log";

const model = AddressModel;
const config = TableConfig["address"];

export class ServiceAddress {
  unique_id = "";
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  address_name = "";
  phone = "";
  street = "";
  type = "";
  village_id = "";
  village = "";
  city = "";
  regency = "";
  province = "";
  country = "";
  lat = 0;
  lng = 0;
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

    if (!existingData) {
      return false;
    }

    existingData.position = existingData?.people_internal?.position?.name || null;
    delete existingData?.people_internal;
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
    var lat, lng;
    this.version = +newVersion;

    if (!existingData) {
      // if (!this.contact_id) throw new Error(`contact id harus di isi`);
      if (!this.contact_name) throw new Error(`contact name harus di isi`);
      if (!this.address_name) throw new Error(`address name harus di isi`);
      // if (!this.village_id) throw new Error(`village id harus di isi`);
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (this.lat) lat = this.lat;
    if (this.lng) lng = this.lng;

    delete this.lat;
    delete this.lng;

    // Handle contact insertion
    if (!this.contact_id) {
      if (this.contact_name) {
        const contact = await this.handleContact(this.contact_name, this.created_by, tx);
        this.contact_id = contact.unique_id;
        this.contact_version = this.contact_version || contact.version;
      }
    } else {
      if (!existingData) {
        const contact = await validateEntity(tx, "contacts", this.contact_id, "contact");
        this.contact_id = contact.unique_id;
        this.contact_name = contact.name;
        this.contact_version = this.contact_version || contact.version;
      }
    }

    if (this.village_id) {
      const findVillage = await tx.villages.findUnique({ where: { id: this.village_id } });

      if (!findVillage) throw new Error("address error : village_id not found");
    }

    // upsert
    const result = await tx.address.upsert({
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

    if (lat && lng) {
      const dataCoordinate = {
        address_id: result.unique_id,
        lat: lat,
        lng: lng,
        created_by: this.created_by,
      };

      const handleCoordinate = await new ServiceCoordinates(dataCoordinate);
      await handleCoordinate.upsert(tx);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "address",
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

    const find = await tx.address.findUnique({
      where: {
        unique_id: result.unique_id,
      },
      include: {
        villages: true,
        coordinates: true,
      },
    });

    return {
      success: true,
      message: find,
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
