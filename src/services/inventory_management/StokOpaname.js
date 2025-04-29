import cleanObject from "../../libs/CleanObject";
import { HandleCatalogue } from "../../libs/HandleCatalogue";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import StokOpnameModel from "../../models/inventory_management/StokOpnameModel";
import ps from "../../models/PrismaModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";
import { ServiceStokOpnameItem } from "./StokOpanameItem";

const model = StokOpnameModel;

export class ServiceStokOpname {
  unique_code = "";
  date = 0;
  status = "";
  created_by = "";
  stok_opname_item = {};

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: { stock_opname_item: true },
    });
    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });
    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: { stock_opname_item: true },
    });
    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert() {
    const { stok_opname_item, ...data } = this;
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    data.version = +newVersion;

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("STOK_OPNAME");
      data.unique_code = Ucode;
    }

    if (existingData) {
      data.date ??= existingData.date;
    } else {
      if (!data.date) throw new Error(`date harus di isi`);
    }

    const upsert = await ps.$transaction(async (tx) => {
      // handle location
      if (this.location_name || this.location_id) {
        const dataCatalogue = {
          unique_id: this.location_id ?? null,
          name: this.location_name ?? null,
          type: "place",
          created_by: this.created_by,
        };
        const location = await HandleCatalogue(tx, dataCatalogue);

        data.location_id = await location.unique_id;
        data.location_name = await location.name;
      }

      const result = await tx.stok_opname.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      if (stok_opname_item) {
        stok_opname_item.stok_opname_id = result.unique_id;
        const sto_item = new ServiceStokOpnameItem(stok_opname_item);
        const upsert_sto_item = await sto_item.upsert(tx);

        result.stok_opname_item = upsert_sto_item.message;
      }

      const dataLog = {
        dataLog: data,
        reference: "stok_opname",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);
      return result;
    });
    return { success: true, message: upsert };
  }

  // async handleCatalogue(tx, catalogueName, createdBy) {
  //   const dataCatalogue = {
  //     unique_id: this.location_id ?? null,
  //     name: catalogueName,
  //     type: "place",
  //     created_by: createdBy,
  //   };
  //   var result;

  //   const catalogue = await new CatalogueExample(dataCatalogue);
  //   const find = await catalogue.get();

  //   if (find) {
  //     result = find;
  //   } else {
  //     const upsert = await catalogue.upsert(tx);
  //     result = upsert.message;
  //   }

  //   return result;
  // }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });
    this.#set(result);
  }

  async delete() {
    const find = await this.get();
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
