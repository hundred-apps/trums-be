import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";
import { ServicePriceTag } from "../Pricetag";
import { ServicesUnits } from "../Units";
import { ServicesCanvassingVendorTax } from "./CanvassingVendorTax";

const model = CanvassingVendorModel;
const config = TableConfig["canvassing_vendor"];

export class ServicesCanvassingVendor {
  unique_id = "";
  canvassing_item_id = "";
  canvassing_item_version = 1;
  pricetag_item_id = "";
  pricetag_item_version = 0;
  vendor_id = "";
  vendor_version = 0;
  catalogue_id = "";
  catalogue_name = "";
  catalogue_version = 0;
  unit_id = "";
  unit_name = "";
  unit_version = 0;
  quantity = 0;
  unit_price = 0;
  total_price = 0;
  is_warranty = false;
  warranty = 0;
  warranty_unit = "";
  discount = 0;
  discount_unit = "";
  delivery_time = 0;
  delivery_unit_time = "";
  delivery_cost = 0;
  sourcing_document = "";
  addtional_information = "";
  status = "";
  created_by = "";
  canvassing_vendor_tax = [];
  location_id = ""; //kebutuhan pricetag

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
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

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
      include: config.includes,
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async checkOnlyUniqueAndStatus(data) {
    if (!data) return false;

    // kalau data masih string, parse jadi object
    if (typeof data === "string") {
      try {
        data = JSON.parse(data);
      } catch (e) {
        return false;
      }
    }

    // ambil key dari object
    const keys = Object.keys(data);

    // cek harus persis hanya ada 2 key: unique_id & status
    return keys.length === 2 && keys.includes("unique_id") && keys.includes("status");
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { canvassing_vendor_tax, ...data } = await this;
    data.version = +newVersion;

    const cek = await this.checkOnlyUniqueAndStatus(data);

    if (data.quantity) data.quantity = +data.quantity;
    if (data.unit_price) data.unit_price = +data.unit_price;
    if (data.total_price) data.total_price = +data.total_price;
    if (data.warranty) data.warranty = +data.warranty;
    if (data.is_warranty) data.is_warranty = JSON.parse(data.is_warranty);
    if (data.discount) data.discount = +data.discount;
    if (data.delivery_time) data.delivery_time = +data.delivery_time;
    if (data.delivery_cost) data.delivery_cost = +data.delivery_cost;
    if (data.pricetag_item_version) data.pricetag_item_version = +data.pricetag_item_version;
    if (data.vendor_version) data.vendor_version = +data.vendor_version;
    if (data.canvassing_item_version) data.canvassing_item_version = +data.canvassing_item_version;
    if (data.catalogue_version) data.catalogue_version = +data.catalogue_version;
    if (data.unit_version) data.unit_version = +data.unit_version;

    if (!existingData) {
      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (!data.total_price && data.unit_price && data.quantity) data.total_price = data.unit_price * data.quantity;
    }

    // vendor (contact)
    if (data.vendor_id) {
      const FindVendor = await validateEntity(tx, "contacts", data.vendor_id, "vendor (contact)");
      data.vendor_version = data.vendor_version ? data.vendor_version : FindVendor.version;
    }

    // canvassing item
    if (data.canvassing_item_id) {
      const FindCanvasItem = await validateEntity(tx, "canvassing_item", data.canvassing_item_id, "canvassing item");
      data.canvassing_item_version = data.canvassing_item_version
        ? data.canvassing_item_version
        : FindCanvasItem.version;
    }

    // canvassing item
    if (data.pricetag_item_id) {
      const FindPriceTag = await validateEntity(tx, "pricetag_item", data.pricetag_item_id, "price tag item");
      data.pricetag_item_version = data.pricetag_item_version ? +data.pricetag_item_version : +FindPriceTag.version;
    }

    // catalogue
    let UpsertCatalogue;
    if (data.catalogue_name && !data.catalogue_id) {
      // Buat unit baru karena hanya ada nama
      const Upsert = await new CatalogueExample({
        name: data.catalogue_name,
      }).upsert(tx);

      UpsertCatalogue = Upsert.message;
    } else if (data.catalogue_id) {
      UpsertCatalogue = await new CatalogueExample({ unique_id: data.catalogue_id }).get();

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
      data.catalogue_version = UpsertCatalogue.version;
    }

    // unit
    let UpsertUnit;
    if (data.unit_name && !data.unit_id) {
      // Buat unit baru karena hanya ada nama
      const UnitCreate = await new ServicesUnits({
        name: data.unit_name,
      }).upsert(tx);
      UpsertUnit = UnitCreate.message;
    } else if (data.unit_id) {
      UpsertUnit = await new ServicesUnits({ unique_id: data.unit_id }).get();

      if (!UpsertUnit) {
        if (data.unit_name) {
          // Kalau unit_name ada, buat baru
          const UnitCreate = await new ServicesUnits({
            unique_id: data.unit_id,
            name: data.unit_name,
          }).upsert(tx);
          UpsertUnit = UnitCreate.message;
        } else {
          // Unit tidak ada dan nama tidak ada → error
          throw new Error(`Unit dengan ID ${data.unit_id} tidak ditemukan`);
        }
      } else {
        data.unit_name = data.unit_name ? data.unit_name : UpsertUnit.name;
      }
    }

    if (UpsertUnit) {
      data.unit_id = UpsertUnit.unique_id;
      data.unit_name = UpsertUnit.name;
      data.unit_version = UpsertUnit.version;
    }

    if (data.location_id) delete data.location_id;
    if (data.catalogue_name) delete data.catalogue_name;

    // handle pricetag & pricetag item
    if (!data.pricetag_item_id && UpsertCatalogue && UpsertUnit) {
      if (!data.pricetag_item_id) {
        const dataPricetag = {
          ...(UpsertCatalogue && { name: UpsertCatalogue?.name }),
          ...(data.location_id && { location_id: data.location_id }),
          type: "in",
          start_date: generateDate,
          owner_id: data.vendor_id,
          created_by: data.created_by,
          pricetag_item: [
            {
              catalogue_id: UpsertCatalogue?.unique_id,
              ...(data.unit_id && { unit_id: UpsertUnit?.unique_id }),
              ...(data.unit_name && { unit_name: UpsertUnit?.name }),
              price: data.total_price,
            },
          ],
        };

        const UpsertPriceTag = await new ServicePriceTag(dataPricetag).upsert(tx);
        data.pricetag_item_id = await UpsertPriceTag.message.pricetag_item[0].unique_id;
        data.pricetag_item_version = await UpsertPriceTag.message.pricetag_item[0].version;
      } else {
        const FindPriceTag = await validateEntity(tx, "pricetag_item", data.pricetag_item_id, "price tag item");
        data.pricetag_item_version = data.pricetag_item_version ? +data.pricetag_item_version : +FindPriceTag.version;
      }
    }

    // upsert
    const result = await tx.canvassing_vendor.upsert({
      where: {
        unique_id: data.unique_id,
      },
      update: {
        ...data,
        updated_at: generateDate,
      },
      create: {
        ...data,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // handle canvassing vendor tax
    if (canvassing_vendor_tax && canvassing_vendor_tax.length > 0) {
      for (const vendor_tax of canvassing_vendor_tax) {
        vendor_tax.canvassing_vendor_id = result.unique_id;
        vendor_tax.created_by = data.created_by;

        const upsertVendorTax = await new ServicesCanvassingVendorTax(vendor_tax).upsert(tx);
      }
    }

    // pricetag item end

    // insert log
    const dataLog = {
      dataLog: data,
      reference: "canvassing_vendor",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: data.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.canvassing_vendor.findUnique({
      where: {
        unique_id: data.unique_id,
      },
      include: config.includes,
    });

    return {
      success: true,
      message: find,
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
