import cleanObject from "../../libs/CleanObject";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ReceivesModel from "../../models/scm/ReceivesModel";
import { HandleLog } from "../Log";
import { ServicesReceiveItem } from "./ReceiveItem";

const model = ReceivesModel;

export class ServicesReceives {
  unique_id = "";
  unique_code = "";
  reference = "";
  reference_id = "";
  from = "";
  from_name = "";
  from_version = "";
  status = "";
  date = 0;
  source_document = "";
  created_by = "";
  receive_item = [];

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
        people: true,
        people_from: true,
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
        people: true,
        people_from: true,
      },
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
    let { receive_item, ...data } = this;
    const newVersion = await HandleVersion(existingData);
    data.version = +newVersion;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await generatePricetagCode(tx.receives, `RECVS/TMP`.toUpperCase());
      data.unique_code = Ucode;
    }

    if (this.from && !existingData) {
      const findFrom = await validateEntity(tx, "people", this.from, "people");
      if (findFrom) {
        this.from_name = this.from_name ? this.from_name : findFrom.name;
        this.from_version = +this.from_version ? +this.from_version : +findFrom.version;
      }
    }

    // upsert
    const result = await tx.receives.upsert({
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
      include: {
        people: true,
        people_from: true,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    if (receive_item?.length >= 1) {
      for (const e of receive_item) {
        e.receive_id = await result.unique_id;
        e.created_by = await this.created_by;

        const receive_item = await new ServicesReceiveItem(e).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "receives",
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

    const find = await tx.receives.findUnique({
      where: { unique_id: result.unique_id },
      include: { receive_item: true },
    });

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
