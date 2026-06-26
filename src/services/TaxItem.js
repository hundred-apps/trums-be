import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleLog } from "./Log";
import ps from "../models/PrismaModel";
import TaxItemModel from "../models/TaxItemModel";
import TaxsModel from "../models/TaxsModel";
import { ServiceTaxs } from "./Taxs";
import { HandleVersion } from "../libs/HandleVersion";
import cleanObject from "../libs/CleanObject";
import { validateEntity } from "../libs/ValidityEntity";
import { ServiceOfferItemVendorTax } from "./OfferItemVendorTax";

const model = TaxItemModel;

export class ServiceTaxsItem {
  unique_id = "";
  catalogue_id = "";
  tax_id = "";
  tax_value = 0;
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
        catalogue: {
          include: {
            brand: {
              select: {
                name: true,
              },
            },
          },
        },
        tax: true,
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
        catalogue: {
          include: {
            brand: {
              select: {
                name: true,
              },
            },
          },
        },
        tax: true,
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

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.tax_id) {
      if (this.tax_value) {
        var taxs = await this.handleTaxs(this.tax_value, this.created_by);

        this.tax_id = taxs.unique_id;
      }
    } else {
      const findTax = await tx.taxs.findUnique({ where: { unique_id: this.tax_id } });

      if (!findTax) {
        throw new Error(`taxs not found`);
      }

      this.tax_value = await findTax.tax_value;
    }

    // handle catalogue
    if (this.catalogue_id && !existingData) {
      const findCatalogue = await validateEntity(tx, "catalogues", this.catalogue_id, "catalogue");
    }

    // upsert
    const result = await tx.tax_item.upsert({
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

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "tax_item",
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

  // handle taxs
  async handleTaxs(tax_value, createdBy) {
    const find = await TaxsModel.findMany();
    const existingCatalogue = find.find((e) => e.tax_value?.trim().toLowerCase() === tax_value?.trim().toLowerCase());

    if (existingCatalogue) {
      return existingCatalogue;
    } else {
      const dataTaxs = {
        tax_value: tax_value,
        created_by: createdBy,
      };

      const taxs = new ServiceTaxs(dataTaxs);
      const upsert = await taxs.upsert();

      return upsert.message;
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
