import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InventoriyMovementItemModel from "../../models/inventory_management/InventoryMovementItemModel";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesInventories } from "./Inventories";

const model = InventoriyMovementItemModel;
const config = TableConfig["inventory_movement_item"];

export class ServicesInventoryMovementItem {
  unique_id = "";
  name = ""; // untuk catalogue name
  catalogue_id = "";
  unit_id = ""; //untuk unit di inventory
  unit_name = ""; //untuk unit di inventory
  location_id = ""; // untuk location di inventory
  location_name = ""; // untuk location di inventory
  movement_id = "";
  inventory_id = "";
  reference = "";
  reference_id = "";
  quantity = 0;
  cost = 0;
  selling_price = 0;
  sn = "";
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  is_traceable = false;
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

    return !existingData ? false : existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: config.includes,
    });

    return get;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.movement_id) throw new Error(`inventory movement item error : movement_id harus di isi`);
      if (!this.cost) throw new Error(`inventory movement item error : cost harus di isi`);
    }

    if (this.quantity) this.quantity = +this.quantity;
    if (this.cost) this.cost = +this.cost;
    if (this.selling_price) this.selling_price = +this.selling_price;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (this.contact_id) {
      const dataContact = {
        unique_id: this.contact_id,
        name: this.contact_name,
        version: this.version,
      };

      const contact = await new ServiceContact(dataContact);

      const find = await contact.get(tx);

      if (!find) throw new Error(`contact tidak ditemukan`);

      this.contact_name = find.name;
      this.contact_version = +find.version;
    }

    // handle inventory
    if (this.is_traceable) {
      this.is_traceable = JSON.parse(this.is_traceable);
      const dataInventories = {
        catalogue_name: this.name,
        location_name: this.location_name,
        is_traceable: JSON.parse(this.is_traceable ?? "false"), // Default false jika undefined/null
        sn: this.sn ?? null,
        quantity: this.quantity ?? 0, // Jika tidak ada, default 0 (bukan null)
        cost: this.cost ?? 0,
        selling_price: this.selling_price ?? 0,
        unit_name: this.unit_name ?? null,
        created_by: this.created_by,
        contact_id: this.contact_id ?? null, // Hanya null jika undefined/null
        contact_name: this.contact_name ?? null,
        contact_version: this.contact_version ?? null,
        unique_id: this.inventory_id ?? null,
        unit_id: this.unit_id ?? null,
        catalogue_id: this.catalogue_id ?? null,
        location_id: this.location_id ?? null,
      };

      const createInventories = await new ServicesInventories(dataInventories).upsert(tx);

      delete this.is_traceable;
      delete this.name;
      delete this.catalogue_id;
      delete this.unit_id;
      delete this.unit_name;
      delete this.location_id;
      delete this.location_name;

      this.inventory_id = createInventories.message.unique_id;
    }

    // insert invetories
    const result = await tx.inventory_movement_item.upsert({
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

    if (!result) throw new Error(`Failed to upsert  ${result}`);

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "inventory_movement_item",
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
