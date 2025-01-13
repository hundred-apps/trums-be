import { PrismaClient } from "@prisma/client";
import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import { convertToKeyValueArray } from "../../libs/HandleObject";
import LogModel from "../../models/LogModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { HandleLog } from "../Log";
import { HandlePurchaseOrderItem } from "./PurchaseOrderItem";

const prismaTransaction = new PrismaClient();
const model = PurchaseOrder;
const modelLog = LogModel;

export class HandlePurchaseOrder {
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
      const unique_id = await GenerateMd5(`${this.unique_code}-${this.vendor_id}-${timestamp}`);

      let upsert;

      const existingData = await this.get();

      console.log(dataWithoutItem);

      // await prismaTransaction.$transaction(async (tx) => {
      //   // Upsert PO
      //   upsert = await tx.purchase_order.upsert({
      //     where: {
      //       unique_id: unique_id,
      //     },
      //     update: { ...dataWithoutItem, version: newVersion, updated_at: timestamp },
      //     create: {
      //       ...dataWithoutItem,
      //       version: newVersion,
      //       created_at: timestamp,
      //       updated_at: timestamp,
      //       unique_id: unique_id,
      //     },
      //   });

      //   // Upsert PO Items
      //   if (item) {
      //     for (const e of this.item) {
      //       const dataForitem = {
      //         order_id: upsert.id,
      //         catalogue_id: e.item_id,
      //         catalogue_version: e.item_version,
      //         total_price: e.total_price,
      //         unit_price: e.unit_price,
      //         quantity: e.quantity,
      //         created_by: 3,
      //       };
      //       const unique_id_po_item = await GenerateMd5(`${upsert.id}-${e.item_id}-${e.total_price}`);

      //       const result = await model.upsert({
      //         where: {
      //           unique_id: unique_id_po_item,
      //         },
      //         update: { ...this, version: newVersion, updated_at: timestamp },
      //         create: {
      //           ...this,
      //           unique_id: unique_id_po_item,
      //           version: newVersion,
      //           created_at: timestamp,
      //           updated_at: timestamp,
      //         },
      //       });
      //     }
      //     delete this.item;
      //   }

      //   // Create Log
      //   await tx.log.create({
      //     data: { ...logData, poId: po.id },
      //   });
      // });

      // if (!existingData) {
      upsert = await model.upsert({
        where: {
          unique_id: unique_id,
        },
        update: { ...dataWithoutItem, version: newVersion, updated_at: timestamp },
        create: {
          ...dataWithoutItem,
          version: newVersion,
          created_at: timestamp,
          updated_at: timestamp,
          unique_id: unique_id,
        },
      });
      // } else {
      //   upsert = await model.update({
      //     where: whereClause,
      //     data: { ...dataWithoutItem, version: newVersion },
      //   });
      // }

      if (item) {
        for (const e of this.item) {
          const dataForitem = {
            order_id: upsert.id,
            catalogue_id: e.item_id,
            catalogue_version: e.item_version,
            total_price: e.total_price,
            unit_price: e.unit_price,
            quantity: e.quantity,
            created_by: 3,
          };

          const modelPoItem = new HandlePurchaseOrderItem(dataForitem);

          const add_purchase_order_item = await modelPoItem.upsert();
          if (!add_purchase_order_item.success) {
            return { success: false, message: add_purchase_order_item.message };
          }
        }
        delete this.item;
      }

      const dataLog = {
        reference: "purchase_order",
        reference_id: upsert.id,
        dataLog: dataWithoutItem,
        action: existingData ? "update" : "add",
        version: newVersion,
        user_id: 1,
      };

      const Loghandle = new HandleLog(dataLog);

      await Loghandle.create();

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
