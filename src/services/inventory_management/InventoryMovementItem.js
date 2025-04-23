import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InventoriyMovementItemModel from "../../models/inventory_management/InventoryMovementItemModel";
import ps from "../../models/PrismaModel";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";

const model = InventoriyMovementItemModel;

export class ServicesInventoryMovementItem {
  unique_id = "";
  movement_id = "";
  inventory_id = "";
  quantity = 0;
  cost = 0;
  selling_price = 0;
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  created_by = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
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
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        inventory_movement: true,
        inventory: true,
      },
    });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (!existingData) {
      if (!this.movement_id) throw new Error(`inventory movement item error : movement_id harus di isi`);
      if (!this.inventory_id) throw new Error(`inventory movement item error : inventory_id harus di isi`);
      if (!this.cost) throw new Error(`inventory movement item error : cost harus di isi`);
    }

    if (this.quantity) this.quantity = +this.quantity;
    if (this.cost) this.cost = +this.cost;
    if (this.selling_price) this.selling_price = +this.selling_price;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (this.contact_name) {
      const dataContact = {
        name: this.contact_name,
        version: this.version,
      };

      if (this.contact_id) dataContact.unique_id = this.contact_id;
      const contact = await new ServiceContact(dataContact);

      if (!this.contact_id) {
        const upsertContact = await contact.upsert(tx);

        this.contact_id = upsertContact.message.unique_id;
        this.contact_version = +upsertContact.message.version;
      } else {
        const find = await contact.get(tx);

        this.contact_version = +find.version;
      }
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
