import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import PurchaseOrderItemModel from "../../models/PurchaseOrderItemModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";

const model = PurchaseOrderItemModel;

export class HandlePurchaseOrderItem {
  unique_id = "";
  order_id = "";
  vendor_id = "";
  vendor_version = 0;
  canvassing_vendor_id = "";
  catalogue_id = "";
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
      const uid = await GenerateString();
      this.unique_id = uid;
    }
    const existingData = await model.findUnique({ where: { unique_id: this.unique_id } });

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
      include: {
        catalogue: true,
      },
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
      this.version = +newVersion;

      // handle catalogue
      if (this.catalogue_name || this.catalogue_id) {
        const dataCatalogue = {
          unique_id: this.catalogue_id ?? undefined,
          name: this.catalogue_name,
          version: this.catalogue_version,
        };

        const catalogue = await new CatalogueExample(dataCatalogue);

        const find = await catalogue.get({ unique_id: this.catalogue_id });
        if (!find) {
          const createCatalogue = await catalogue.upsert(tx);
          this.catalogue_id = await createCatalogue.message.unique_id;
        } else {
          this.catalogue_id = await find.unique_id;
        }

        const price = this.unit_price * this.quantity;

        this.total_price = price;
      }

      // Melakukan upsert (insert jika data belum ada, update jika sudah ada)
      const result = await tx.purchase_order_item.upsert({
        where: {
          unique_id: this.unique_id,
        },
        update: { ...this, updated_at: timestamp },
        create: {
          ...this,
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
        created_by: this.created_by,
      };

      const Loghandle = new HandleLog(dataChange);

      const insertLog = await Loghandle.create(tx.logs);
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
