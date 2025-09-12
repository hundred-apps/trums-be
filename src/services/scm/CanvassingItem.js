import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import CanvassingItemModel from "../../models/scm/CanvassingItemModel";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";
import { ServicesCanvassingVendor } from "./CanvassingVendor";

const model = CanvassingItemModel;
const config = TableConfig["canvassing_item"];

export class ServicesCanvassingItem {
  unique_id = "";
  canvassing_id = "";
  canvassing_version = 0;
  purchase_request_item_id = "";
  purchase_request_item_version = 0;
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  created_by = "";
  canvassing_vendor = [];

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

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { canvassing_vendor, ...data } = this;
    data.version = +newVersion;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    // handle canvassing
    if (data.canvassing_id) {
      const findCanvassing = await validateEntity(tx, "canvassing", data.canvassing_id, "canvassing");
      if (findCanvassing)
        data.canvassing_version = data.canvassing_version ? +data.canvassing_version : findCanvassing.version;
    }

    // handle item request
    // if (data.purchase_request_item_id) {
    //   const FindPrItems = await validateEntity(
    //     tx,
    //     "purchase_request_items",
    //     data.purchase_request_item_id,
    //     "purchase request items"
    //   );
    //   if (FindPrItems)
    //     data.purchase_request_item_version = data.purchase_request_item_version
    //       ? +data.purchase_request_item_version
    //       : FindPrItems.version;
    // }

    // unit
    let UpsertUnit;
    if (data.unit_name && !data.unit_id) {
      // Buat unit baru karena hanya ada nama
      const UnitCreate = await new ServicesUnits({
        name: data.unit_name,
      }).upsert(tx);
      UpsertUnit = UnitCreate.message;
    } else if (data.unit_id) {
      UpsertUnit = await new ServicesUnits({ unique_id: data.unit_id }).get();

      if (!UpsertUnit) {
        if (data.unit_name) {
          // Kalau unit_name ada, buat baru
          const UnitCreate = await new ServicesUnits({
            unique_id: data.unit_id,
            name: data.unit_name,
          }).upsert(tx);
          UpsertUnit = UnitCreate.message;
        } else {
          // Unit tidak ada dan nama tidak ada → error
          throw new Error(`Unit dengan ID ${data.unit_id} tidak ditemukan`);
        }
      } else {
        data.unit_name = data.unit_name ? data.unit_name : UpsertUnit.name;
      }
    }

    if (UpsertUnit) {
      data.unit_name = data.unit_name ?? UpsertUnit.name;
      data.unit_version = data.unit_version ? +data.unit_version : UpsertUnit.version;
    }

    // upsert
    const result = await tx.canvassing_item.upsert({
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
      include: config.includes,
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // handle canvassing vendor
    if (canvassing_vendor && canvassing_vendor.length > 0) {
      for (const vendor of canvassing_vendor) {
        vendor.canvassing_item_id = result.unique_id;
        vendor.created_by = data.created_by;

        const upsertVendorTax = await new ServicesCanvassingVendor(vendor).upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: data,
      reference: "canvassing_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: data.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog?.success) {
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
