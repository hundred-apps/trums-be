import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import PurchaseRequestItemsModel from "../../models/scm/PurchaseRequestItemsModel";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";

const model = PurchaseRequestItemsModel;
const config = TableConfig["purchase_request_items"];

export class ServicePurchaseRequestItems {
  unique_id = "";
  unique_code = "";
  purchase_request_id = "";
  purchase_request_version = 1;
  item_request_id = "";
  item_request_version = 1;
  catalogue_name = "";
  item_request_number = "";
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  request_quantity = 0;
  request_purchase_quantity = 0;
  status = "";
  version = 1;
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
    if (this.unique_id) {
      const existingData = await model.findUnique({
        where: { unique_id: this.unique_id },
        include: config.includes,
      });

      return !existingData ? false : existingData;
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

    if (!this.unique_id) {
      this.unique_id = await GenerateString();
    }

    if (this.purchase_request_version) this.purchase_request_version = +this.purchase_request_version;
    if (this.item_request_version) this.item_request_version = +this.item_request_version;
    if (this.request_quantity) this.request_quantity = +this.request_quantity;
    if (this.request_purchase_quantity) this.request_purchase_quantity = +this.request_purchase_quantity;

    if (!existingData) {
      if (!this.purchase_request_id) throw new Error("purchase_request_id is required ");
    }

    if (!this?.unique_code && !existingData?.unique_code) {
      const Ucode = await GenerateUniqueCode("PR-ITEMS");
      this.unique_code = Ucode;
    }

    // find purchase request
    if (this.purchase_request_id) {
      const FindPurhaseRequest = await validateEntity(
        tx,
        "purchase_request",
        this.purchase_request_id,
        "purchase request"
      );
      this.purchase_request_version = this.purchase_request_version
        ? +this.purchase_request_version
        : +FindPurhaseRequest.version;
    }

    // find item request
    if (this.item_request_id) {
      const FindPurhaseRequest = await validateEntity(tx, "item_request", this.item_request_id, "purchase request");
      this.item_request_version = this.item_request_version ? +this.item_request_version : +FindPurhaseRequest.version;
    }

    // unit
    let UpsertUnit;
    if (this.unit_name && !this.unit_id) {
      // Buat unit baru karena hanya ada nama
      const Upsert = await new ServicesUnits({
        name: this.unit_name,
      }).upsert(tx);

      UpsertUnit = Upsert.message;
    } else if (this.unit_id) {
      UpsertUnit = await new ServicesUnits({ unique_id: this.unit_id }).get();

      if (!UpsertUnit) {
        if (this.unit_name) {
          // Kalau unit_name ada, buat baru
          const Upsert = await new ServicesUnits({
            unique_id: this.unit_id,
            name: this.unit_name,
            created_by: this.created_by,
          }).upsert(tx);

          UpsertUnit = Upsert.message;
        } else {
          // Unit tidak ada dan nama tidak ada → error
          throw new Error(`unit dengan ID ${this.unit_id} tidak ditemukan`);
        }
      }
    }

    if (UpsertUnit) {
      this.unit_name = this.unit_name ?? UpsertUnit.name;
      this.unit_version = this.unit_version ?? UpsertUnit.version;
    }

    // upsert
    const result = await tx.purchase_request_items.upsert({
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
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "purchase_request_items",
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
