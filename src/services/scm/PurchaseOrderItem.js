import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { HelperDelete } from "../../helper/HelperDelete";
import { getReferencePricetagItem } from "../../helper/HelperPricetagItem";
import { getPurchaseOrderItemStatus } from "../../helper/HelperPurchaseOrderItem";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import { CatalogueExample } from "../Catalogues";
import { ServicesItemRequestTrail } from "../ItemRequestTrail";
import { HandleLog } from "../Log";
import { ServicesPurchaseOrderItemTaxs } from "./PurchaseOrderItemTax";

const model = PurchaseOrderItemModel;
const config = TableConfig["purchase_order_item"];

export class HandlePurchaseOrderItem {
  unique_id = "";
  order_id = "";
  order_version = 1;
  vendor_id = "";
  vendor_name = "";
  vendor_version = 1;
  item_request_trail_id = "";
  item_request_trail_version = 1;
  pr_item_request_trail_id = "";
  pr_item_request_trail_version = 1;
  pricetag_item_id = "";
  pricetag_item_id_version = 0;
  item_request_id = ""; // deleted
  item_request_version = 1; // deleted
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 1;
  unit_id = "";
  unit_name = "";
  unit_version = 1;
  quantity = 0;
  unit_price = 0;
  total_price = 0;
  po_unit_price = 0;
  buy_price = 0;
  is_warranty = false;
  warranty = 0;
  warranty_unit = "hari";
  is_discount = false;
  discount = 0;
  discount_unit = "percent";
  delivery_time = 0;
  delivery_unit_time = "hari";
  delivery_cost = 0;
  sourcing_document = "";
  additional_information = "";
  status = "";
  delivery = "";
  reason = "";
  created_by = "";
  purchase_order_item_tax = [];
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
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async get() {
    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id }, include: config.includes });

    if (!existingData) {
      return existingData;
    }

    const cekStatus = await getPurchaseOrderItemStatus(existingData);

    if (existingData?.pricetag_item?.reference_id) {
      await getReferencePricetagItem(existingData.pricetag_item);
    }

    return existingData;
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
      include: config.includes,
    });

    if (get && get.length > 0) {
      for (const existingData of get) {
        const cekStatus = await getPurchaseOrderItemStatus(existingData);
      }
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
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

  async upsert(tx) {
    try {
      const timestamp = await GenerateDate();
      const read = await this.get();
      const newVersion = await HandleVersion(read);
      const { purchase_order_item_tax, ...data } = this;
      data.version = +newVersion;

      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && read) {
        const hapusData = { unique_id: read.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "purchase_order_item", hapusData, false);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (data.order_version) data.order_version = +data.order_version;
      if (data.vendor_version) data.vendor_version = +data.vendor_version;
      if (data.item_request_trail_version) data.item_request_trail_version = +data.item_request_trail_version;
      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.delivery_time) data.delivery_time = +data.delivery_time;
      if (data.quantity) data.quantity = +data.quantity;
      if (data.unit_price) data.unit_price = +data.unit_price;
      if (data.total_price) data.total_price = +data.total_price;
      if (data.po_unit_price) data.po_unit_price = +data.po_unit_price;
      if (data.buy_price) data.buy_price = +data.buy_price;

      if (data.warranty) data.warranty = +data.warranty;
      if (data.discount) data.discount = +data.discount;
      if (data.delivery_costs) data.delivery_costs = +data.delivery_costs;
      if (data.is_warranty) data.is_warranty = JSON.parse(data.is_warranty);
      if (data.is_discount) data.is_discount = JSON.parse(data.is_discount);
      if (data.pr_item_request_trail_version) data.pr_item_request_trail_version = +data.pr_item_request_trail_version;
      if (data.pricetag_item_id_version) data.pricetag_item_id_version = +data.pricetag_item_id_version;

      if (data.pricetag_item_id && !read) {
        const findPricetagItem = await validateEntity(
          tx,
          "pricetag_item",
          data.pricetag_item_id,
          "purchase order item error : pricetag_item_id",
        );

        data.pricetag_item_id_version = data.pricetag_item_id_version
          ? +data.pricetag_item_id_version
          : +findPricetagItem.version;
      }

      // catalogue
      let UpsertCatalogue = await HelperCatalogue(tx, data);

      // unit
      let UpsertUnit = await HelperUnit(tx, data);

      // handle vendor
      if (data.vendor_id && !read) {
        const findVendor = await validateEntity(tx, "contacts", data.vendor_id, "po item error : vendor_id");
        if (findVendor) data.vendor_name = data.vendor_name ? data.vendor_name : findVendor.name;
        if (findVendor) data.vendor_version = data.vendor_version ? +data.vendor_version : +findVendor.version;
      }

      // validasi trail (sekali saja)
      const trail = await new ServicesItemRequestTrail({
        unique_id: data.item_request_trail_id ?? "",
      }).get();

      // siapkan payload trail
      const payload = {
        item_request_id: data.item_request_id ? data.item_request_id : (trail?.item_request_id ?? ""),
        item_request_version: data.item_request_version
          ? +data.item_request_version
          : (trail?.item_request_version ?? 0),
        reference: "po",
        reference_id: data.order_id ?? "",
        reference_version: data.version ?? 0,
        quantity: data.quantity,
        status: data.status === "draft" ? "waiting" : data.status === "waiting_approval" ? "waiting" : data.status,
        created_by: data.created_by,
      };

      // update kalau read, insert kalau tidak
      payload.unique_id = data?.item_request_trail_id ?? read?.item_request_trail_id ?? "";

      // simpan trail
      if (trail || (data.item_request_id && payload.unique_id)) {
        const dataTrail = await new ServicesItemRequestTrail(payload).upsert(tx);

        if (dataTrail.success) {
          data.item_request_trail_id = data.item_request_trail_id
            ? data.item_request_trail_id
            : dataTrail.message.unique_id;
          data.item_request_trail_version = data.item_request_trail_version
            ? +data.item_request_trail_version
            : +dataTrail.message.version;
        }
      }

      // handle purchase order
      if (data.order_id && !read) {
        const findOrder = await validateEntity(tx, "purchase_order", data.order_id, "purchase order");
        if (findOrder) data.order_version = data.order_version ? +data.order_version : +findOrder.version;
      }

      // handle item request trail
      if (data.item_request_trail_id && !read) {
        const findIRTrail = await validateEntity(
          tx,
          "item_request_trail",
          data.item_request_trail_id,
          "item request_trail",
        );
        data.item_request_trail_version = data.item_request_trail_version
          ? +data.item_request_trail_version
          : +findIRTrail.version;
      }

      // handle pr item request trails
      if (data.pr_item_request_trail_id && !read) {
        const FindPrRequestTrail = await validateEntity(
          tx,
          "item_request_trail",
          data.pr_item_request_trail_id,
          "pr item request trail",
        );

        if (FindPrRequestTrail)
          data.pr_item_request_trail_version = data.pr_item_request_trail_version
            ? +data.pr_item_request_trail_version
            : +FindPrRequestTrail.version;

        const dataItemRequestTrail = {
          item_request_id: FindPrRequestTrail.item_request_id,
          item_request_version: FindPrRequestTrail.item_request_version,
          reference: "po",
          reference_id: data.order_id,
          quantity: data.quantity,
          status: data.status,
        };

        const upsertTrail = await new ServicesItemRequestTrail(dataItemRequestTrail).upsert(tx);
      }

      delete data.item_request_id;
      delete data.item_request_version;

      // Melakukan upsert (insert jika data belum ada, update jika sudah ada)
      const result = await tx.purchase_order_item.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: { ...data, updated_at: timestamp, created_by: undefined },
        create: {
          ...data,
          created_at: timestamp,
          updated_at: timestamp,
        },
      });

      if (!result) throw new Error(`Failed to upsert  ${result}`);

      // handle po item tax
      if (purchase_order_item_tax && purchase_order_item_tax.length > 0) {
        for (const po_tax of purchase_order_item_tax) {
          po_tax.purchase_order_item_id = result.unique_id;
          po_tax.created_by = data.created_by;

          const upsertVendorTax = await new ServicesPurchaseOrderItemTaxs(po_tax).upsert(tx);
        }
      }

      const dataChange = {
        reference: "purchase_order_item",
        reference_id: result.id,
        dataLog: data,
        action: read ? "update" : "add",
        version: newVersion,
        created_by: data.created_by,
      };

      const Loghandle = new HandleLog(dataChange);

      const insertLog = await Loghandle.create(tx.logs);
      if (!insertLog.success) {
        return { success: false, message: insertLog };
      }

      const find = await tx.purchase_order_item.findUnique({
        where: {
          unique_id: data.unique_id,
        },
        include: config.includes,
      });

      return {
        success: true,
        message: find,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message || "An error occurred",
      };
    }
  }
}
