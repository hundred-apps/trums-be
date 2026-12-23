import TableConfig from "../../config/TableConfig";
import { GetReferenceCanvassing } from "../../helper/HelperCanvassing";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { ValidateEnum } from "../../libs/ValidateEnum";
import { validateEntity } from "../../libs/ValidityEntity";
import CanvassingVendorModel from "../../models/scm/CanvassingVendorModel";
import { HandleLog } from "../Log";
import { ServicePriceTag } from "../Pricetag";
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
  total_selling_price = 0;
  selling_price = 0;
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
  profit = 0;
  profit_unit = "";
  fee = 0;
  fee_unit = "";
  ongkir = 0;
  ongkir_unit = "";

  profit_nominal = 0;
  profit_percent = 0;
  fee_nominal = 0;
  fee_percent = 0;
  expected_delivery = 0;

  reference = "";
  reference_id = "";

  type_item = "";
  equivalent_id = "";
  created_by = "";
  canvassing_vendor_tax = [];
  reference_transaction = [];
  location_id = ""; //kebutuhan pricetag
  files = [];
  type_file = "";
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
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

    if (existingData) {
      const findFiles = await HelperGetFiles("canvassing_vendor", existingData.unique_id);
      existingData.files = findFiles;

      await HelperGetTransactionRef("canvassing_vendor", existingData);
      await GetReferenceCanvassing(existingData);

      return existingData;
    } else {
      return false;
    }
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

    for (const element of get) {
      const findFiles = await HelperGetFiles("canvassing_vendor", element.unique_id);
      element.files = findFiles;

      await HelperGetTransactionRef("canvassing_vendor", element);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  static async getExportRows() {
    const activeRecord = { OR: [{ is_deleted: false }, { is_deleted: null }] };
    const catalogueFields = { select: { name: true, brand: { select: { name: true } } } };
    const contactFields = { name: true, phone: true, email: true };
    const offers = await model.findMany({
      where: {
        ...activeRecord,
        canvassing_item: { is: { ...activeRecord, canvassing: { isNot: null } } },
      },
      orderBy: { id: "desc" },
      select: {
        unit_price: true,
        vendor: { select: { ...contactFields, parent: { select: contactFields } } },
        catalogue: catalogueFields,
        canvassing_item: { select: { catalogue_name: true, catalogue: catalogueFields } },
      },
    });

    return offers.map(({ vendor, catalogue, canvassing_item, unit_price }) => ({
      vendorName: vendor?.parent?.name || vendor?.name || "",
      contact: vendor?.phone || vendor?.email || vendor?.parent?.phone || vendor?.parent?.email || "",
      itemName: catalogue?.name || canvassing_item.catalogue_name || canvassing_item.catalogue?.name || "",
      brandName: (catalogue ?? canvassing_item.catalogue)?.brand?.name ?? "",
      price: unit_price,
    }));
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
    let savedFiles = [];

    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { canvassing_vendor_tax, reference_transaction, files, type_file, ...data } = await this;
    data.version = +newVersion;
    savedFiles = files;

    try {
      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);
      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "canvassing_vendor", hapusData, []);

        if (hapus.success) {
          return {
            success: true,
            action: "delete",
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (data.type_item) {
        const cekEnum = ["request", "equivalent", "quotation", "original"];
        await ValidateEnum(data.type_item, cekEnum, "type_item");
      }
      // if (files && files.length > 1) throw new Error("file only 1");

      const cek = await this.checkOnlyUniqueAndStatus(data);

      if (data.profit) data.profit = +data.profit;
      if (data.fee) data.fee = +data.fee;
      if (data.ongkir) data.ongkir = +data.ongkir;
      if (data.quantity) data.quantity = +data.quantity;
      if (data.unit_price) data.unit_price = +data.unit_price;
      if (data.total_price) data.total_price = +data.total_price;
      if (data.selling_price) data.selling_price = +data.selling_price;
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
      if (data.total_selling_price) data.total_selling_price = +data.total_selling_price;
      if (data.profit_nominal) data.profit_nominal = +data.profit_nominal;
      if (data.profit_percent) data.profit_percent = +data.profit_percent;
      if (data.fee_nominal) data.fee_nominal = +data.fee_nominal;
      if (data.fee_percent) data.fee_percent = +data.fee_percent;

      if (!existingData) {
        if (!data.unique_id) {
          const generateId = await GenerateString();
          data.unique_id = generateId;
        }

        if (!data.total_price && data.unit_price && data.quantity) data.total_price = data.unit_price * data.quantity;
      }

      if (!existingData) {
        // vendor (contact)
        if (data.vendor_id) {
          const FindVendor = await validateEntity(
            tx,
            "contacts",
            data.vendor_id,
            "canvassing vendor error : vendor (contact)",
          );
          data.vendor_version = data.vendor_version ? data.vendor_version : FindVendor.version;
        }

        // canvassing item
        if (data.canvassing_item_id) {
          const FindCanvasItem = await validateEntity(
            tx,
            "canvassing_item",
            data.canvassing_item_id,
            "canvassing vendor error : canvassing_item",
          );
          data.canvassing_item_version = data.canvassing_item_version
            ? data.canvassing_item_version
            : FindCanvasItem.version;
        }

        if (data.type_item === "equivalent") {
          data.equivalent_id = data.canvassing_item_id;
        }

        // canvassing item (equivalent)
        if (data.equivalent_id) {
          const findEquivalent = await validateEntity(
            tx,
            "canvassing_item",
            data.equivalent_id,
            "canvassing vendor error : equivalent_id",
          );
        }

        // pricetag item
        if (data.pricetag_item_id) {
          const FindPriceTag = await validateEntity(
            tx,
            "pricetag_item",
            data.pricetag_item_id,
            "canvassing vendor error : price_tag_item_id",
          );
          data.pricetag_item_version = data.pricetag_item_version ? +data.pricetag_item_version : +FindPriceTag.version;
        }

        // handle reference
        if (data.reference) {
          if (data.reference === "canvassing_vendor") {
            if (data.reference_id) {
              const findReference = await validateEntity(
                tx,
                "canvassing_vendor",
                data.reference_id,
                "canvassing vendor",
              );
            }
          } else if (data.reference === "purchase_order_item") {
            if (data.reference_id) {
              const findReference = await validateEntity(
                tx,
                "purchase_order_item",
                data.reference_id,
                "purchase_order_item",
              );
            }
          }
        }
      }

      // catalogue
      let UpsertCatalogue = await HelperCatalogue(tx, data);

      // unit
      let UpsertUnit = await HelperUnit(tx, data);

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
          if (!existingData) {
            const FindPriceTag = await validateEntity(tx, "pricetag_item", data.pricetag_item_id, "price tag item");
            data.pricetag_item_version = data.pricetag_item_version
              ? +data.pricetag_item_version
              : +FindPriceTag.version;
          }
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
          created_by: undefined,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) {
        throw new Error(`canvassing vendor error : failed to upsert  ${result}`);
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "canvassing_vendor", type_file);

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, data, "canvassing_vendor");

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
        action: existingData ? "update" : "add",
        message: find,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`canvassing vendor error : Failed to upsert  ${error}`);
    }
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

    const DeleteFiles = await HelperDeleteFiles("canvassing_vendor", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
