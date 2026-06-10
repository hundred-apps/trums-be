import TableConfig from "../config/TableConfig";
import { HelperDelete } from "../helper/HelperDelete";
import { HelperRelationGetTrails } from "../helper/HelperItemRequestTrail";
import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { ValidateEnum } from "../libs/ValidateEnum";
import { validateEntity } from "../libs/ValidityEntity";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";
import { ServicesItemRequest } from "./ItemRequest";
import { HandleLog } from "./Log";
import { ServicePurchaseRequest } from "./scm/PurchaseRequest";

const model = ItemRequestTrailModel;
const config = TableConfig["item_request_trail"];

export class ServicesItemRequestTrail {
  unique_id = "";
  item_request_id = "";
  item_request_version = 1;
  reference = "";
  reference_id = "";
  reference_version = 0;
  quantity = 0;
  status = "";
  created_by = "";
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

    if (existingData) {
      await HelperRelationGetTrails(existingData);

      return existingData;
    } else {
      return false;
    }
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
        await HelperRelationGetTrails(item);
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
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (this.is_deleted) this.is_deleted = JSON.parse(this.is_deleted);

    if (this.is_deleted && existingData) {
      const hapusData = { unique_id: existingData.unique_id, created_by: this.created_by };
      const hapus = await HelperDelete(tx, "item_request_trail", hapusData, true);

      if (hapus.success) {
        return {
          success: true,
          message: hapus.message,
        };
      } else {
        throw new Error(`error delete item : ${hapus.message}`);
      }
    }

    if (this.quantity) this.quantity = +this.quantity;

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    if (this.status) {
      const num = ["waiting", "done", "rejected", "draft"];
      await ValidateEnum(this.status, num, "item_request_trail error : status");
    }

    // handle reference
    if (this.reference && !existingData) {
      switch (this.reference) {
        case "po":
          const findPO = await validateEntity(tx, "purchase_order", this.reference_id, "purchase order");
          this.reference_version = this.reference_version > 0 ? this.reference_version : findPO.version;
          break;
        case "pr":
          const findPr = await validateEntity(tx, "purchase_request", this.reference_id, "purchase request");
          this.reference_version = this.reference_version > 0 ? this.reference_version : findPr.version;
          break;
        case "inventory":
          const findInventory = await validateEntity(tx, "inventories", this.reference_id, "inventory");
          this.reference_version = this.reference_version > 0 ? this.reference_version : findInventory.version;
          break;

        case "checkin":
        case "checkout":
        case "movement_item":
          const FindMovementItem = await validateEntity(
            tx,
            "inventory_movement_item",
            this.reference_id,
            "inventory movement item",
          );
          this.reference_version = this.reference_version > 0 ? this.reference_version : FindMovementItem.version;
          break;

        default:
          throw new Error("reference tidak valid");
      }
    }

    if (this.item_request_id && !existingData) {
      const findItemRequest = await validateEntity(tx, "item_request", this.item_request_id, "item request");

      this.item_request_version = this.item_request_version ?? findItemRequest.version;
    }

    if (this.status === "done") {
      const item_request_id = existingData.item_request_id ?? this.item_request_id;
      // const findItemRequest = await validateEntity(tx, "item_request", item_request_id, "item request");

      const log = await tx.logs.findFirst({
        where: {
          reference: "item_request",
          reference_id: item_request_id,
          key: "request_qty",
        },
        orderBy: { version: "desc" },
      });

      const request_qty_from_logs = log ? Number(log.value) : 0;

      if (this.quantity > request_qty_from_logs) throw new Error("quantity approve melebihi request");

      const approved_qty = this.quantity;
      let rejected_qty = 0;
      let remaining_qty = 0;

      if (request_qty_from_logs && request_qty_from_logs !== this.quantity) {
        rejected_qty = Math.max(request_qty_from_logs - this.quantity, 0);
        remaining_qty = rejected_qty;
      }

      const data = {
        unique_id: item_request_id,
        approved_qty,
        rejected_qty,
        remaining_qty,
      };

      const updateItemRequest = await new ServicesItemRequest(data).upsert(tx);
    } else if (this.status === "rejected") {
      const item_request_id = existingData.item_request_id ?? this.item_request_id;
      // const findItemRequest = await validateEntity(tx, "item_request", item_request_id, "item request");

      // ambil log yang sesuai
      const logs = await tx.logs.findMany({
        where: { reference: "item_request", reference_id: item_request_id },
        orderBy: { version: "desc" },
      });

      let request_qty_from_logs = 0;

      // loop semua logs
      for (const e of logs) {
        if (e.key === "request_qty") {
          request_qty_from_logs = Number(e.value);
          break;
        }

        if (request_qty_from_logs) break; // cukup ambil yang pertama ketemu (log terbaru)
      }

      if (this.quantity > request_qty_from_logs) throw new Error("quantity rejected melebihi request");

      const data = {
        unique_id: item_request_id,
        rejected_qty: this.quantity,
      };

      const updateItemRequest = await new ServicesItemRequest(data).upsert(tx);
    }

    const result = await tx.item_request_trail.upsert({
      where: { unique_id: this.unique_id },
      update: { ...this, updated_at: generateDate, created_by: undefined },
      create: { ...this, created_at: generateDate, updated_at: generateDate },
    });

    if (!result) throw new Error(`Failed to upsert result`);

    const dataLog = {
      dataLog: this,
      reference: "item_request_trail",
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
