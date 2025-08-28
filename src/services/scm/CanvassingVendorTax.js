import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import ps from "../../models/PrismaModel";
import CanvassingVendorTaxModel from "../../models/scm/CanvassingVendorTax";
import { HandleLog } from "../Log";
import { ServiceTaxs } from "../Taxs";

const model = CanvassingVendorTaxModel;

export class ServicesCanvassingVendorTax {
  unique_id = "";
  canvassing_vendor_id = "";
  tax_id = "";
  tax_name = "";
  tax_value = "";
  tax_amount = 0;
  include = false;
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
      include: {
        canvassing_vendor: true,
        taxs: true,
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
        canvassing_vendor: true,
        taxs: true,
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
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.canvassing_vendor_id) throw new Error("canvassign vendor tax error : canvassing_vendor_id is required");
      if (!this.tax_id) throw new Error("canvassign vendor tax error : tax_id is required");
    }

    // taxs
    let UpsertTax;
    if (this.tax_name && !this.tax_id) {
      // Buat unit baru karena hanya ada nama
      const TaxCreate = await new ServiceTaxs({
        ...(this.tax_name && { tax_name: this.tax_name }),
        ...(this.tax_value && { tax_value: this.tax_value }),
        created_by: this.created_by,
      }).upsert(tx);
      UpsertTax = TaxCreate.message;
    } else if (this.tax_id) {
      UpsertTax = await new ServiceTaxs({ unique_id: this.tax_id }).get();

      if (!UpsertTax) {
        if (this.tax_name) {
          // Kalau tax_name ada, buat baru
          const TaxCreate = await new ServiceTaxs({
            unique_id: this.tax_id,
            ...(this.tax_name && { tax_name: this.tax_name }),
            ...(this.tax_value && { tax_value: this.tax_value }),
            created_by: this.created_by,
          }).upsert(tx);
          UpsertTax = TaxCreate.message;
        } else {
          // Unit tidak ada dan nama tidak ada → error
          throw new Error(`Unit dengan ID ${this.tax_id} tidak ditemukan`);
        }
      }
    }

    if (UpsertTax) {
      this.tax_id = this.tax_id ?? UpsertTax.unique_id;
      this.tax_name = this.tax_name ?? UpsertTax.tax_name;
      this.tax_value = this.tax_value ?? UpsertTax.tax_value;
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (this.tax_amount) this.tax_amount = +this.tax_amount;
    if (this.include) this.include = JSON.parse(this.include);

    // handle canvassing vendor
    if (this.canvassing_vendor_id) {
      const findCanvassingVendor = await validateEntity(
        tx,
        "canvassing_vendor",
        this.canvassing_vendor_id,
        "canvassing vendor"
      );
    }

    // handle tax
    if (this.tax_id) {
      const findTax = await validateEntity(tx, "taxs", this.tax_id, "tax");
      if (findTax) {
        this.tax_name = this.tax_name ? this.tax_name : findTax.tax_name;
        this.tax_value = this.tax_value ? this.tax_value : findTax.tax_value;
      }
    }

    // upsert
    const result = await tx.canvassing_vendor_tax.upsert({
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
      include: {
        canvassing_vendor: true,
        taxs: true,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "canvassing_vendor_tax",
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
