import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import { convertToKeyValueArray } from "../../libs/HandleObject";
import LogModel from "../../models/LogModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { HandleLog } from "../Log";
import { HandlePurchaseOrderItem } from "./PurchaseOrderItem";
import ps from "../../models/PrismaModel";

const model = PurchaseOrder;
const modelLog = LogModel;

export class HandlePurchaseOrder {
  unique_id = "";
  unique_code = "";
  vendor_id = 0;
  vendor_name = "";
  vendor_version = 0;
  sourcing_document = "";
  total_price = 0;
  delivery_address_id = 0;
  delivery_address_version = 0;
  expected_arrival = 0;
  is_discount = false;
  discount = 0;
  discount_unit = "percent";
  delivery_cost = 0;
  additional_information = "";
  status = "draft";
  item = [];
  created_by = 0;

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
    const existingData = await model.findUnique({ where: { unique_code: this.unique_code } });

    return existingData;
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert() {
    try {
      const newVersion = await this.#newVersion();
      const { item, ...dataWithoutItem } = this;
      const timestamp = await GenerateDate();
      const unique_id = await GenerateMd5(`${this.unique_code}`);
      const existingData = await this.get();

      if (!existingData) {
        if (this.unique_code) {
          const UCode = await GenerateMd5(`${this.vendor_id}-${timestamp}`);
          this.unique_code = UCode;
        }
      }

      const upsert = await ps.$transaction(async (tx) => {
        // insert po
        const upsertResult = await this.#upsertMainData(tx, unique_id, dataWithoutItem, newVersion, timestamp);

        // jika ada item insert po item
        if (item) await this.#upsertItems(tx, upsertResult.id, newVersion, timestamp);

        // insert log
        existingData ? delete dataWithoutItem.created_by : null;
        await this.#createLog(tx, upsertResult.id, dataWithoutItem, existingData, newVersion, timestamp);
        return upsertResult;
      });

      return {
        success: true,
        message: upsert,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message || "An error occurred",
      };
    }
  }

  async #upsertMainData(tx, unique_id, data, version, timestamp) {
    return tx.purchase_order.upsert({
      where: { unique_id },
      update: { ...data, version, updated_at: timestamp },
      create: { ...data, version, created_at: timestamp, updated_at: timestamp, unique_id },
    });
  }

  async #upsertItems(tx, orderId, newVersion, timestamp) {
    for (const e of this.item) {
      const unique_id = await GenerateMd5(`${orderId}-${e.item_id}-${e.item_version}`);
      const po_item = new HandlePurchaseOrderItem({ catalogue_id: e.item_id });
      const version = await po_item.newVersion();

      const dataForItem = {
        unique_id,
        order_id: orderId,
        catalogue_id: e.item_id,
        catalogue_version: e.item_version,
        total_price: e.total_price,
        unit_price: e.unit_price,
        quantity: e.quantity,
        created_by: this.created_by,
        version,
      };

      const addPurchaseOrderItem = await tx.purchase_order_item.upsert({
        where: { unique_id },
        update: { ...dataForItem, updated_at: timestamp },
        create: { ...dataForItem, created_at: timestamp, updated_at: timestamp },
      });

      if (!addPurchaseOrderItem) {
        throw new Error(`Failed to upsert purchase order item with item_id ${e.item_id}`);
      }

      await this.#createLog(
        tx,
        addPurchaseOrderItem.id,
        dataForItem,
        null,
        newVersion,
        timestamp,
        "purchase_order_item"
      );
    }
    delete this.item;
  }

  async #createLog(tx, referenceId, data, existingData, version, timestamp, reference = "purchase_order") {
    const dataForLog = convertToKeyValueArray(data);
    for (const e of dataForLog) {
      if (e.key === "id" || e.key === "unique_code") continue;

      const generateId = await GenerateMd5(
        `${reference}-${referenceId}-${e.key.toString()}-${e.value.toString()}-${timestamp}`
      );

      await tx.logs.create({
        data: {
          unique_id: generateId,
          reference,
          reference_id: referenceId.toString(),
          key: e.key.toString(),
          value: e.value.toString(),
          action: existingData ? "update" : "add",
          timestamp,
          user_id: this.created_by,
          version: +version,
          created_at: timestamp,
          updated_at: timestamp,
          created_by: this.created_by,
        },
      });
    }
  }

  async read() {
    try {
      const read = await model.findMany({
        include: {
          purchase_order_item: {
            include: {
              catalogue: true,
            },
          },
        },
      });

      var resultItem = [];

      for (const e of read) {
        const po_item = e.purchase_order_item;

        for (const item of po_item) {
          const changeItem = item.catalogue;

          const log = await modelLog.findMany({
            where: {
              reference_id: item.catalogue_id.toString(),
              reference: "catalogue",
              version: {
                lte: item.catalogue_version,
              },
            },
            select: {
              key: true,
              value: true,
              version: true,
              reference: true,
              reference_id: true,
            },
          });

          for (const v of log) {
            if (typeof changeItem[v.key] === "number") {
              // Cek apakah value memiliki desimal (berarti float)
              changeItem[v.key] = v.value.includes(".") ? parseFloat(v.value) : parseInt(v.value);
            } else {
              changeItem[v.key] = v.value;
            }
          }

          resultItem.push({
            po_id: e.unique_code,
            item_id: item.catalogue_id,
            item_version: item.catalogue_version,
            ...item.catalogue,
            quantity: item.quantity,
            total_price: item.total_price,
            unit_price: item.unit_price,
          });
        }
      }

      return {
        success: true,
        message: resultItem,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message || "An error occurred",
      };
    }
  }

  async read_by_unique_code() {
    const read = await model.findUnique({
      where: {
        unique_code: this.unique_code,
      },
      include: {
        purchase_order_item: {
          include: {
            catalogue: true,
          },
        },
      },
    });

    if (!read) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    return {
      success: true,
      message: read,
    };
  }
}
