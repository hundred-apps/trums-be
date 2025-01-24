import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import { convertToKeyValueArray } from "../../libs/HandleObject";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import { HandleLog } from "../Log";

const model = PurchaseOrderItemModel;

export class HandlePurchaseOrderItem {
  unique_id = "";
  order_id = 0;
  vendor_id = 0;
  vendor_version = 0;
  canvassing_vendor_id = 0;
  catalogue_id = 0;
  catalogue_name = "";
  catalogue_version = 0;
  quantity = "";
  unit_price = "";
  total_price = "";
  is_warranty = false;
  warranty = "";
  warranty_unit = "hari";
  is_discount = false;
  discount = "";
  discount_unit = "percent";
  delivery_time = 0;
  delivery_unit_time = "hari";
  delivery_cost = "";
  sourcing_document = "";
  additional_information = "";
  user_id = 0;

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
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id } });

    return existingData;
  }

  async newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert() {
    try {
      const unique_id_po_item = await GenerateMd5(`${this.order_id}-${this.unique_id}-${this}`);
      const timestamp = await GenerateDate();
      // Mencari data berdasarkan where clause
      const read = await this.get();
      const newVersion = await this.newVersion();

      // Melakukan upsert (insert jika data belum ada, update jika sudah ada)
      const result = await model.upsert({
        where: {
          unique_id: unique_id_po_item,
        },
        update: { ...this, version: newVersion, updated_at: timestamp },
        create: {
          ...this,
          unique_id: unique_id_po_item,
          version: newVersion,
          created_at: timestamp,
          updated_at: timestamp,
        },
      });

      const dataChange = {
        reference: "purchase_order_item",
        reference_id: result.id,
        dataLog: this,
        action: read ? "update" : "add",
        version: newVersion,
        user_id: this.user_id,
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
