import { convertToKeyValueArray } from "../../libs/HandleObject";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import { HandleLog } from "../Log";

const model = PurchaseOrderItemModel;

export class HandlePurchaseOrderItem {
  order_id = 0;
  catalogue_id = 0;
  catalogue_version = 0;
  unique_code = 0;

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
    const existingData = await model.findUnique({ where: { id: this.catalogue_id } });

    return existingData;
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert() {
    try {
      // Mencari data berdasarkan where clause
      const read = await this.get();
      const newVersion = await this.#newVersion();

      // Melakukan upsert (insert jika data belum ada, update jika sudah ada)
      const result = await model.upsert({
        where: {
          id: this.catalogue_id,
        },
        update: { ...this, version: newVersion },
        create: { ...this, version: newVersion },
      });

      const dataChange = {
        reference: "purchase_order_item",
        reference_id: result.id,
        dataLog: this,
        action: read ? "update" : "add",
        version: newVersion,
        user_id: 1,
      };

      const Loghandle = new HandleLog(dataChange);

      const insertLog = await Loghandle.create();
      if (!insertLog.success) {
        return { success: false, message: insertLog };
      }

      return {
        success: true,
        message: result,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message || "An error occurred",
      };
    }
  }
}
