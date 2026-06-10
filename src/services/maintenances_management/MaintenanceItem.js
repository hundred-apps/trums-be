import TableConfig from "../../config/TableConfig";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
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
  quantity = 0;
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  status = "";
  created_by = "";
  files = [];
  type_file = "";
  is_deleted = false;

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

    if (!existingData) {
      return false;
    }

    const findFiles = await HelperGetFiles("maintenance_item", existingData.unique_id);
    existingData.files = findFiles;

    return existingData;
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

    if (get && get.length > 0) {
      for (const item of get) {
        const findFiles = await HelperGetFiles("maintenance_item", item.unique_id);
        item.files = findFiles;
      }
    }

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    let savedFiles = [];

    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      const { files, type_file, ...data } = this;

      data.version = +newVersion;
      savedFiles = files;

      if (!existingData) {
        if (!data.maintenance_id) throw new Error("maintenance_id is required");
      }

      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "maintenance_item", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (data.maintenance_version) data.maintenance_version = +data.maintenance_version;
      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.inventory_version) data.inventory_version = +data.inventory_version;
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.quantity) data.quantity = +data.quantity;

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (!data.unique_code && !existingData.unique_code) {
        const Ucode = await GenerateUniqueCode("MAINTENANCE ITEM");
        data.unique_code = Ucode;
      }
      // handle maintenance
      if (data.maintenance_id) {
        const findMaintenance = await tx.maintenances.findUnique({
          where: { unique_id: data.maintenance_id },
        });

        if (!findMaintenance) throw new Error("maintenance item error : maintenance not found");
        data.maintenance_version = data.maintenance_version ? +data.maintenance_version : +findMaintenance.version;
      }

      // handle catalogue
      const catalogue = await this.handleCatalogue(tx);
      if (catalogue) {
        data.catalogue_id = await catalogue.unique_id;
        data.catalogue_version = !data.catalogue_version ? catalogue.version : data.catalogue_version;
      } else {
        delete data.catalogue_id;
      }

      // handle inventory
      if (data.inventory_id) {
        const findInventory = await tx.inventories.findUnique({
          where: { unique_id: data.inventory_id },
        });

        if (!findInventory) throw new Error("maintenance item error : inventory not found");
        if (!data.inventory_name) throw new Error("maintenance item error : inventory_name is required");
        data.inventory_version = data.inventory_version ? +data.inventory_version : +findInventory.version;
      }

      // handle unit
      const units = await HelperUnit(tx, data);

      const result = await tx.maintenance_item.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate, created_by: undefined },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      // handle file
      await HelperInsertFiles(tx, files, result, "maintenance_item", type_file);

      const dataLog = {
        dataLog: data,
        reference: "maintenance_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      return { success: true, message: result };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`maintenance item error : Failed to upsert  ${error.message}`);
    }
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
