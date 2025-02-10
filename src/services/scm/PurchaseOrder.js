import { GenerateDate, GenerateMd5, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import LogModel from "../../models/LogModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { HandleLog } from "../Log";
import { HandlePurchaseOrderItem } from "./PurchaseOrderItem";
import ps from "../../models/PrismaModel";
import { ServicesNotification } from "../../libs/handleNotification";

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
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id } });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        purchase_order_item: true,
      },
    });

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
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
      const existingData = await this.get();

      if (!dataWithoutItem.unique_id) {
        const uid = await GenerateString();
        dataWithoutItem.unique_id = uid;
      }

      if (!dataWithoutItem.unique_code && !existingData.unique_code) {
        const Ucode = await GenerateUniqueCode("PO");
        dataWithoutItem.unique_code = Ucode;
      }

      const upsert = await ps.$transaction(async (tx) => {
        // insert po
        const upsertResult = await this.#upsertMainData(tx, this.unique_id, dataWithoutItem, newVersion, timestamp);

        // jika ada item insert po item
        if (item) await this.#upsertItems(tx, upsertResult.unique_id, newVersion, timestamp);

        // insert log
        existingData ? delete dataWithoutItem.created_by : null;
        const dataLog = {
          dataLog: dataWithoutItem,
          reference: "purchase_order",
          reference_id: this.unique_id,
          action: existingData ? "update" : "add",
          created_by: this.created_by,
          version: +newVersion,
        };

        const log = await this.#createLog(tx, dataLog);

        return upsertResult;
      });

      const dataNotif = {
        title: {
          id: "Purchase Order",
          en: "Purchase Order",
        },
        body: {
          id: !existingData ? "Pesanan berhasil dibuat" : "Pesanan berhasil diubah",
          en: !existingData ? "Order successfully created" : "Order successfully edited",
        },
        payload: upsert,
        member: [
          {
            lang: "id",
            fcm_token:
              "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhcHBfbmFtZSI6Imdvb2Rqb2JfbGl0ZSIsInVzZXJfaWQiOjI0NCwicGxhdGZvcm0iOiJhbmRyb2lkIiwiZmNtX3Rva2VuIjoiZGlZM0psWktTZU9yamtOWGlOQVQ1ejpBUEE5MWJIUTFfeUQxTFBQX3pHVGRrbEJ3eDlzaUVDeDZVaE1oM01JOTBqb3ZiUThvbzJFYVpER2RyUVN0X05NSWF3aDFzMHl3TURmenZKdG5FYURwLUc1N0Q3dUM3Ny1QYTU1c0lubWhZNUtYYWpNNFAzR0tsdElsWHZ6emFvNmlZSHlfSVZRU0RQNiIsImlkZW50aWZpZXIiOiJPU00xLjE4MDIwMS4wMDciLCJpYXQiOjE3MjczMjg5MTUsImV4cCI6MTcyNzkzMzcxNX0.bvN4YrWCs-78z6Pjj1pPn2ab9fVfJ-csaEr_nBqwOC8",
          },
        ],
      };

      const notif = await this.#sendNotif(dataNotif);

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
      const po_item = new HandlePurchaseOrderItem({ unique_id: unique_id });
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

      // insert log
      const dataLog = {
        dataLog: dataForItem,
        reference: "purchase_order_item",
        reference_id: this.unique_id,
        action: "add",
        created_by: this.created_by,
        version: +newVersion,
      };

      const log = await this.#createLog(tx, dataLog);

      // await this.#createLog(
      //   tx,
      //   addPurchaseOrderItem.id,
      //   dataForItem,
      //   null,
      //   newVersion,
      //   timestamp,
      //   "purchase_order_item"
      // );
    }
    delete this.item;
  }

  async #createLog(tx, data) {
    const log = await new HandleLog(data);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    return insertLog.message;
  }

  async readSync() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const read = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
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
        success: true,
        message: "No data found",
      };
    }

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
          po_id: e.unique_id,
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
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: read,
    };
  }

  async read_by_unique_id() {
    const read = await model.findUnique({
      where: {
        unique_id: this.unique_id,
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

  async delete() {
    const cek = await this.get();

    if (!cek) {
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
      message: cek,
    };
  }

  async #sendNotif(data) {
    const notif = await new ServicesNotification(data);
    const result = await notif.SendNotification();

    return result;
  }
}
