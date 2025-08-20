import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import MaintenanceItemModel from "../../models/maintenances/MaintenanceItemModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";

const model = MaintenanceItemModel;
const config = TableConfig["maintenance_item"];

export class ServiceMaintenanceItem {
  unique_id = "";
  unique_code = "";
  maintenance_id = "";
  maintenance_version = 0;
  inventory_id = "";
  inventory_name = "";
  inventory_version = 0;
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  quantity = "";
  unit_id = "";
  unit_name = "";
  unit_version = "";
  status = "";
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
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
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
      include: config.includes,
    });
    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.maintenance_id) throw new Error("maintenance_id is required");
    }

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("MAINTENANCE ITEM");
      this.unique_code = Ucode;
    }

    // handle maintenance
    if (this.maintenance_id) {
      const findMaintenance = await tx.maintenances.findUnique({
        where: { unique_id: this.maintenance_id },
      });

      if (!findMaintenance) throw new Error("maintenance item error : maintenance not found");
      this.maintenance_version = this.maintenance_version ? +this.maintenance_version : +findMaintenance.version;
    }

    // handle catalogue
    const catalogue = await this.handleCatalogue(tx);
    if (catalogue) {
      this.catalogue_id = await catalogue.unique_id;
      this.catalogue_version = !this.catalogue_version ? catalogue.version : this.catalogue_version;
    } else {
      delete this.catalogue_id;
    }

    // handle inventory
    if (this.inventory_id) {
      const findInventory = await tx.inventories.findUnique({
        where: { unique_id: this.inventory_id },
      });

      if (!findInventory) throw new Error("maintenance item error : inventory not found");
      if (!this.inventory_name) throw new Error("maintenance item error : inventory_name is required");
      this.inventory_version = this.inventory_version ? +this.inventory_version : +findInventory.version;
    }

    // handle unit
    if (this.unit_id) {
      const findUnit = await tx.units.findUnique({
        where: { unique_id: this.unit_id },
      });

      if (!findUnit) throw new Error("unit not found");
      this.unit_version = this.unit_version ? +this.unit_version : +findUnit.version;
      this.unit_name = !this.unit_name ? findUnit.name : this.unit_name;
    }

    const result = await tx.maintenance_item.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this, updated_at: generateDate },
      create: { ...this, created_at: generateDate, updated_at: generateDate },
    });
    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "maintenance_item",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };
    const log = await new HandleLog(dataLog);
    const insertLog = await log.create(tx.logs);
    if (!insertLog.success) throw new Error(insertLog.message);

    return { success: true, message: result };
  }

  async handleCatalogue(tx) {
    let cek = true;
    if (!this.catalogue_name && !this.catalogue_id) return false;
    const dataCatalogue = {
      type: "item",
      created_by: this.created_by,
    };

    if (!this.catalogue_id) {
      cek = false;
    } else {
      const find = await tx.catalogues.findUnique({
        where: { unique_id: this.catalogue_id },
      });

      if (find) {
        cek = find;
      } else {
        cek = false;
        dataCatalogue.unique_id = this.catalogue_id;
      }
    }

    if (!cek) {
      if (!this.catalogue_name) return false;
      dataCatalogue.name = this.catalogue_name;

      const catalogue = new CatalogueExample(dataCatalogue);
      const upsert = await catalogue.upsert(tx);

      return upsert.message;
    } else {
      return cek;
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
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
