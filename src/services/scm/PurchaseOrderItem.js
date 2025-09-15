import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import { CatalogueExample } from "../Catalogues";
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
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 1;
  quantity = 0;
  unit_price = 0;
  total_price = 0;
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
  created_by = "";
  purchase_order_item_tax = [];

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

      if (data.order_version) data.order_version = +data.order_version;
      if (data.vendor_version) data.vendor_version = +data.vendor_version;
      if (data.item_request_trail_version) data.item_request_trail_version = +data.item_request_trail_version;
      if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
      if (data.delivery_time) data.delivery_time = +data.delivery_time;
      if (data.quantity) data.quantity = +data.quantity;
      if (data.unit_price) data.unit_price = +data.unit_price;
      if (data.total_price) data.total_price = +data.total_price;
      if (data.warranty) data.warranty = +data.warranty;
      if (data.discount) data.discount = +data.discount;
      if (data.delivery_costs) data.delivery_costs = +data.delivery_costs;
      if (data.is_warranty) data.is_warranty = JSON.parse(data.is_warranty);
      if (data.is_discount) data.is_discount = JSON.parse(data.is_discount);

      // handle catalogue
      let UpsertCatalogue;
      if (data.catalogue_name && !data.catalogue_id) {
        // Cek apakah nama catalogue sudah ada
        const existingCatalogue = await tx.catalogues.findFirst({
          where: { name: data.catalogue_name },
        }); // asumsi ada method findOne, kalau tidak bisa pakai getByName

        if (existingCatalogue) {
          // kalau sudah ada, pakai yang existing
          UpsertCatalogue = existingCatalogue;
        } else {
          // kalau belum ada, buat baru
          const Upsert = await new CatalogueExample({
            name: data.catalogue_name,
            created_by: data.created_by,
          }).upsert(tx);

          UpsertCatalogue = Upsert.message;
        }
      } else if (data.catalogue_id) {
        UpsertCatalogue = await new CatalogueExample({
          unique_id: data.catalogue_id,
        }).get();

        if (!UpsertCatalogue) {
          if (data.catalogue_name) {
            // Kalau catalogue_name ada, buat baru
            const Upsert = await new CatalogueExample({
              unique_id: data.catalogue_id,
              name: data.catalogue_name,
              created_by: data.created_by,
            }).upsert(tx);

            UpsertCatalogue = Upsert.message;
          } else {
            // Unit tidak ada dan nama tidak ada → error
            throw new Error(`catalogue dengan ID ${data.catalogue_id} tidak ditemukan`);
          }
        }
      }

      if (UpsertCatalogue) {
        data.catalogue_name = UpsertCatalogue.name;
        data.catalogue_version = UpsertCatalogue.version;
      }

      // handle vendor
      if (data.vendor_id) {
        const findVendor = await validateEntity(tx, "contacts", data.vendor_id, "vendor");
        if (findVendor) data.vendor_name = data.vendor_name ? data.vendor_name : findVendor.name;
        if (findVendor) data.vendor_version = data.vendor_version ? +data.vendor_version : +findVendor.version;
      }

      // handle item request trail
      if (data.item_request_trail_id) {
        const findItemRequestTrail = await validateEntity(
          tx,
          "item_request_trail",
          data.item_request_trail_id,
          "item request trail"
        );

        data.item_request_trail_version = data.item_request_trail_version
          ? +data.item_request_trail_version
          : findItemRequestTrail.version;
      }

      // handle purchase order
      if (data.order_id) {
        const findOrder = await validateEntity(tx, "purchase_order", data.order_id, "purchase order");
        if (findOrder) data.order_version = data.order_version ? +data.order_version : +findOrder.version;
      }

      // Melakukan upsert (insert jika data belum ada, update jika sudah ada)
      const result = await tx.purchase_order_item.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: { ...data, updated_at: timestamp },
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
