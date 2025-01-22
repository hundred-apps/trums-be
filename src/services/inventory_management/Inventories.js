import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import CataloguesModel from "../../models/CataloguesModel";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import ps from "../../models/PrismaModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";

const model = InventoriesModel;

export class ServicesInventories {
  unique_id = "";
  unique_code = "";
  catalogue_id = "";
  catalogue_name = "";
  location_id = "";
  location_name = "";
  is_traceable = false;
  sn = "";
  unit_id = "";
  unit_name = "";
  quantity = 0;
  cost = 0;

  constructor(data) {
    if (data !== null) {
      this.#set(data);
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    const upsert = await ps.$transaction(async (tx) => {
      // insert catalogue
      const find = await CataloguesModel.findMany();

      const cek = find.some((e) => e.name.toLowerCase() === this.catalogue_name.trim().toLowerCase());

      console.log(cek);

      var dataCatalogue = {
        name: this.catalogue_name,
      };

      if (cek) {
        dataCatalogue.unique_id = cek.unique_id;
      }

      const catalogue = new CatalogueExample(dataCatalogue);
      await catalogue.upsert();

      // insert invetories
      const result = await tx.inventories.upsert({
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
        reference: "inventories",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
      };

      const log = await new HandleLog(dataLog);

      const insertLog = await log.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }

      return result;
    });

    return {
      success: true,
      message: upsert,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async detele() {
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
