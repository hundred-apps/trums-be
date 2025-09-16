import { GenerateDate, GenerateMd5, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import LogModel from "../../models/LogModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { HandleLog } from "../Log";
import { HandlePurchaseOrderItem } from "./PurchaseOrderItem";
import ps from "../../models/PrismaModel";
import { ServicesNotification } from "../../libs/handleNotification";
import { HandleVersion } from "../../libs/HandleVersion";
import { ServiceContact } from "../Contact";
import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { HelperGetTrails, HelperItemRequestTrail } from "../../helper/HelperItemRequestTrail";
import { ServicesFiles } from "../Files";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { validateEntity } from "../../libs/ValidityEntity";
import { HelperGetFiles } from "../../helper/HelperFiles";
import ItemRequestTrailModel from "../../models/ItemRequestTrailModel";

const model = PurchaseOrder;
const modelLog = LogModel;
const config = TableConfig["purchase_order"];

export class HandlePurchaseOrder {
  unique_id = "";
  unique_code = "";
  vendor_id = "";
  vendor_name = "";
  vendor_version = 0;
  sourcing_document = "";
  total_price = 0;
  delivery_address_id = "";
  delivery_address_version = 0;
  expected_arrival = 0;
  is_discount = false;
  discount = 0;
  discount_unit = "percent";
  delivery_cost = 0;
  additional_information = "";
  status = "draft";
  date = 0;
  item = [];
  item_request_trail = [];
  files = [];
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
      return false;
    }

    const existingData = await model.findUnique({ where: { unique_id: this.unique_id }, include: config.includes });

    if (existingData) {
      const findFiles = await HelperGetFiles("purchase_order", existingData.unique_id);
      existingData.files = findFiles;

      const findItemRequestTrail = await HelperGetTrails("po", existingData);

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

    if (get && get.length > 0) {
      for (const item of get) {
        const findFiles = await HelperGetFiles("purchase_order", item.unique_id);
        item.files = findFiles;
        await HelperGetTrails("po", item);
      }
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  getTotalPrice() {
    return this.item.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  }

  async upsert() {
    let savedFiles = [];

    try {
      const { item, item_request_trail, files, ...data } = this;
      const timestamp = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      savedFiles = files;

      if (data.vendor_version) data.vendor_version = +data.vendor_version;
      if (data.total_price) data.total_price = +data.total_price;
      if (data.delivery_address_version) data.delivery_address_version = +data.delivery_address_version;
      if (data.expected_arrival) data.expected_arrival = +data.expected_arrival;
      if (data.discount) data.discount = +data.discount;
      if (data.delivery_cost) data.delivery_cost = +data.delivery_cost;
      if (data.date) data.date = +data.date;
      if (data.is_discount) data.is_discount = JSON.parse(data.is_discount);

      // if (item) {
      //   data.total_price = await this.getTotalPrice();
      // }

      data.unique_id = data.unique_id || (await GenerateString());
      data.unique_code = data.unique_code || existingData.unique_code || (await GenerateUniqueCode("PO"));

      const upsert = await ps.$transaction(async (tx) => {
        // handle vendor
        if (data.vendor_name) await this.#handleVendor(tx, data, item);

        // handle po
        const upsertResult = await this.#upsertMainData(tx, data, newVersion, timestamp);

        if (data.delivery_address_id) {
          const FindDevliveryAddress = await validateEntity(
            tx,
            "address",
            data.delivery_address_id,
            "delivery address"
          );
          data.delivery_address_version = data.delivery_address_version || FindDevliveryAddress.version;
        }

        // // handle items request trail
        // let lastTrail = null;
        // if (item_request_trail && item_request_trail?.length >= 1) {
        //   const handleItemRequestTrail = await HelperItemRequestTrail(tx, item_request_trail, "po", data);

        //   lastTrail = handleItemRequestTrail[handleItemRequestTrail.length - 1].message;
        // }

        // handle item
        if (item) {
          // jika ada trail, tambahkan field ke setiap item
          const itemsWithTrail = item.map((e) => ({
            ...e,
            order_id: upsertResult.unique_id,
            order_version: +upsertResult.version,
            // ...(lastTrail && {
            //   item_request_trail_id: lastTrail.unique_id,
            //   item_request_trail_version: lastTrail.version,
            // }),
          }));

          const cekItem = await this.#upsertItems(tx, upsertResult.unique_id, itemsWithTrail);
        }

        // handle file
        if (files?.length >= 1) {
          for (const dataFIles of files) {
            const data = {
              reference: "purchase_order",
              reference_id: upsertResult.unique_id,
              filename: dataFIles.filename,
              filename_original: dataFIles.originalname,
              mime_type: dataFIles.mimetype,
              image_path: "/files",
            };

            const FilesCreate = await new ServicesFiles(data).upsert(tx);
          }
        }

        if (!existingData) delete data.created_by;

        await this.#createLog(tx, {
          dataLog: data,
          reference: "purchase_order",
          reference_id: data.unique_id,
          action: existingData ? "update" : "add",
          created_by: this.created_by,
          version: +newVersion,
        });

        return tx.purchase_order.findUnique({
          where: { unique_id: data.unique_id },
          include: { purchase_order_item: true },
        });
      });

      // await this.#sendNotif({
      //   title: { id: "Purchase Order", en: "Purchase Order" },
      //   body: {
      //     id: existingData ? "Pesanan berhasil diubah" : "Pesanan berhasil dibuat",
      //     en: existingData ? "Order successfully edited" : "Order successfully created",
      //   },
      //   payload: upsert,
      //   member: [{ lang: "id", fcm_token: "TOKEN_FCM" }],
      // });

      return { success: true, message: upsert };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }
      return { success: false, message: error.message || "An error occurred" };
    }
  }

  async #handleVendor(tx, data, item) {
    const contactData = {
      unique_id: data.vendor_id ?? null,
      name: data.vendor_name,
      email: data.vendor_email ?? null,
      phone: data.vendor_phone ?? null,
      version: data.vendor_version,
    };

    const contact = new ServiceContact(contactData);
    const existingContact = await contact.get({ unique_id: contactData.unique_id });

    if (!existingContact) {
      const newContact = await contact.upsert(tx);
      data.vendor_id = newContact.message.unique_id;
      item.vendor_id = newContact.message.unique_id;
      item.vendor_version = newContact.message.version;
    } else {
      data.vendor_id = existingContact.unique_id;
      item.vendor_id = existingContact.unique_id;
      item.vendor_version = existingContact.version;
    }
  }

  async #upsertMainData(tx, data, version, timestamp) {
    return tx.purchase_order.upsert({
      where: { unique_id: data.unique_id },
      update: { ...data, version, updated_at: timestamp },
      create: { ...data, version, created_at: timestamp, updated_at: timestamp },
    });
  }

  async #upsertItems(tx, orderId, item) {
    var result = [];
    for (const e of item) {
      const dataForItem = {
        unique_id: e.unique_id || "",
        order_id: orderId,
        catalogue_id: e.item_id,
        catalogue_name: e.item_name,
        catalogue_version: e.item_version,
        item_request_trail_id: e.item_request_trail_id ?? null,
        item_request_trail_version: e.item_request_trail_version ?? null,
        vendor_id: e.vendor_id,
        vendor_name: e.vendor_name,
        vendor_version: e.vendor_version,
        unit_price: e.unit_price,
        quantity: e.quantity,
        total_price: e.total_price ?? null,
        is_warranty: e.is_warranty ?? false,
        warranty: e.warranty ?? null,
        warranty_unit: e.warranty_unit ?? null,
        is_discount: e.is_discount ?? false,
        discount: e.discount ?? 0,
        discount_unit: e.discount_unit ?? "percent",
        delivery_time: e.delivery_time ?? null,
        delivery_unit_time: e.delivery_unit_time ?? null,
        delivery_cost: e.delivery_cost ?? 0,
        sourcing_document: e.sourcing_document ?? null,
        additional_information: e.additional_information ?? "",
        status: e.status ? e.status : this.status,
        created_by: this.created_by,
      };

      const po_item = new HandlePurchaseOrderItem(dataForItem);
      const insert = await po_item.upsert(tx);

      if (!insert.success) {
        throw new Error(insert.message);
      }

      result.push(insert.message);
    }
    delete this.item;

    return result;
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
        success: false,
        message: "No data found",
        code: 404,
      };
    }

    var resultItem = [];

    for (const e of read) {
      const po_item = e.purchase_order_item;

      for (const item of po_item) {
        if (item.catalogue_id) {
          // const changeItem = item.catalogue;

          const log = await modelLog.findMany({
            where: {
              reference_id: item.catalogue_id?.toString(),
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

          // for (const v of log) {
          //   if (typeof changeItem[v.key] === "number") {
          //     // Cek apakah value memiliki desimal (berarti float)
          //     changeItem[v.key] = v.value.includes(".") ? parseFloat(v.value) : parseInt(v.value);
          //   } else {
          //     changeItem[v.key] = v.value;
          //   }
          // }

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
    }

    return {
      success: true,
      current_page: parseInt(page),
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
      include: config.includes,
    });

    if (!read) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    if (read.purchase_order_item && read.purchase_order_item.length > 0) {
      let item_request_trail = [];
      for (const e of read.purchase_order_item) {
        const FindRequestTrail = await ItemRequestTrailModel.findMany({
          where: {
            reference: "po",
            reference_id: read.unique_id,
            item_request_id: e.item_request_trail.item_request_id,
          },
        });

        item_request_trail.push(...FindRequestTrail);
      }

      read.item_request_trail = item_request_trail;
    }

    const findFiles = await HelperGetFiles("purchase_order", read.unique_id);
    read.files = findFiles;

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
