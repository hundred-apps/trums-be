import {
  GenerateDate,
  GenerateMd5,
  generatePricetagCode,
  GenerateString,
  GenerateUniqueCode,
} from "../../libs/HandleGenerate";
import LogModel from "../../models/LogModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { HandleLog } from "../Log";
import { HandlePurchaseOrderItem } from "./PurchaseOrderItem";
import { withTransaction } from "../../models/PrismaModel";
import { ServicesNotification } from "../../libs/handleNotification";
import { HandleVersion } from "../../libs/HandleVersion";
import { ServiceContact } from "../Contact";
import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { validateEntity } from "../../libs/ValidityEntity";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import ItemRequestTrailModel from "../../models/ItemRequestTrailModel";
import { HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import { PurchaseOrderRelation } from "../../helper/HelperPurchaseOrder";
import { ServicePurchaseOrderBank } from "./PurchaseOrderBank";
import { ServicesItemRequestTrail } from "../ItemRequestTrail";
import { ServicePaymentTerms } from "../PaymentTerms";
import { ServicesInquiries } from "../inventory_management/Inquiries";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { FindApprovedRab } from "../../helper/HelperCanvassing";
import { FindFilesPeople } from "../../helper/HelperPeople";
import { CreateDocument } from "../../helper/HelperDocuments";

const model = PurchaseOrder;
const modelLog = LogModel;
const config = TableConfig["purchase_order"];

export class HandlePurchaseOrder {
  unique_id = "";
  unique_code = "";
  type = "";
  vendor_id = "";
  vendor_name = "";
  vendor_version = 0;
  pic_id = "";
  pic_name = "";
  pic_version = 0;

  delivery_method = "";
  delivery_description = "";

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
  is_tempo = "";
  term_payment_value = 0;
  term_payment = "";
  term_payment_unit = "";
  method_payment = "";
  item = [];
  item_request_trail = [];
  ref_trans_adj = [];
  purchase_order_bank = [];
  files = [];
  type_file = "";
  created_by = "";
  payment_terms = [];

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
      await PurchaseOrderRelation(existingData);

      await FindApprovedRab(existingData, "purchase_order");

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
        await PurchaseOrderRelation(item);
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

  async upsert(transaction) {
    let savedFiles = [];

    try {
      const { item, item_request_trail, files, type_file, ref_trans_adj, purchase_order_bank, payment_terms, ...data } =
        this;
      const timestamp = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      savedFiles = files;

      if (data.vendor_version) data.vendor_version = +data.vendor_version;
      if (data.total_price) data.total_price = parseFloat(data.total_price);

      if (data.delivery_address_version) data.delivery_address_version = +data.delivery_address_version;
      if (data.expected_arrival) data.expected_arrival = +data.expected_arrival;
      if (data.discount) data.discount = parseFloat(data.discount);
      if (data.delivery_cost) data.delivery_cost = parseFloat(data.delivery_cost);
      if (data.date) data.date = +data.date;
      if (data.is_discount) data.is_discount = JSON.parse(data.is_discount);
      if (data.is_tempo) data.is_tempo = JSON.parse(data.is_tempo);
      if (data.term_payment_value) data.term_payment_value = +data.term_payment_value;
      if (data.pic_version) data.pic_version = +data.pic_version;

      data.unique_id = data.unique_id || (await GenerateString());

      const upsert = await withTransaction(transaction, async (tx) => {
        if (!data.unique_code && !existingData.unique_code) {
          let Ucode;
          if (data.type === "so") {
            Ucode = await generatePricetagCode(tx.purchase_order, `SO/TMP`.toUpperCase());
          } else {
            Ucode = await generatePricetagCode(tx.purchase_order, `PO/TMP`.toUpperCase());
          }

          data.unique_code = Ucode;
        }

        // handle vendor
        if (data.vendor_name) await this.#handleVendor(tx, data, item);

        if (data.delivery_address_id && !existingData) {
          const FindDevliveryAddress = await validateEntity(
            tx,
            "address",
            data.delivery_address_id,
            "delivery address",
          );
          data.delivery_address_version = data.delivery_address_version || FindDevliveryAddress.version;
        }

        // handle pic
        if (data.pic_id && !existingData) {
          const findPic = await validateEntity(tx, "contacts", data.pic_id, "pic");
          data.pic_name = data.pic_name || findPic.name;
          data.pic_version = +data.pic_version || findPic.version;
        }

        // handle po
        const upsertResult = await this.#upsertMainData(tx, data, newVersion, timestamp);

        // handle po bank
        if (purchase_order_bank && purchase_order_bank.length > 0) {
          for (const bank of purchase_order_bank) {
            bank.created_by = data.created_by;
            bank.reference = bank.reference ?? "purchase_order";
            bank.reference_id = bank.reference_id.length > 0 ? bank?.reference_id : upsertResult.unique_id;

            const po_bank = await new ServicePurchaseOrderBank(bank).upsert(tx);
          }
        }

        // handle item
        if (item) {
          const itemsWithTrail = item.map((e) => ({
            ...e,
            order_id: upsertResult.unique_id,
            order_version: +upsertResult.version,
          }));

          const cekItem = await this.#upsertItems(tx, upsertResult.unique_id, itemsWithTrail);

          if (cekItem.length > 0) {
            upsertResult.purchase_order_item = cekItem;
          }
        }

        if (payment_terms && payment_terms.length > 0) {
          for (let i = 0; i < payment_terms.length; i++) {
            const term = payment_terms[i];
            term.reference = "po";
            term.reference_id = upsertResult.unique_id;
            term.created_by = data.created_by;
            term.order = i + 1; // urutan mulai dari 1

            const servicePaymentTerms = new ServicePaymentTerms(term);
            await servicePaymentTerms.upsert(tx);
          }
        }

        // handle reference transaction adjustment
        await HelperRefrenceTransaction(tx, ref_trans_adj, data, "po");

        // handle file
        await HelperInsertFiles(tx, files, upsertResult, "purchase_order", type_file);

        const finalStatus = data.status ?? existingData.status;
        const finalType = data.type ?? existingData.type;

        // hanya ketika berubah jadi approve dan type nya so
        // INQUIRY CEKIN

        if (
          (finalType === "so" || finalType === "po") &&
          finalStatus === "approve" &&
          existingData.status !== "approve"
        ) {
          const inq = {
            reference: finalType,
            reference_id: upsertResult.unique_id,
            request_by_id: data.created_by,
            status: "draft",
            priority: "high",
            type: "internal",
            request_to_id: upsertResult.vendor_id,
            request_to_version: upsertResult.vendor_version,
            address_id: upsertResult.delivery_address_id,
            address_version: upsertResult.delivery_address_version,
            item_request: [],
            date: timestamp,
            created_by: data.created_by,
          };

          const item_request = [];

          for (const item of upsertResult.purchase_order_item) {
            let finalItem = item;

            // jika catalogue_id kosong
            if (!item.catalogue_id) {
              const findItem = await tx.purchase_order_item.findFirst({
                where: {
                  unique_id: item.unique_id,
                },
              });

              if (findItem) {
                finalItem = {
                  ...item,

                  catalogue_id: findItem.catalogue_id,
                  catalogue_name: findItem.catalogue_name,
                  catalogue_version: findItem.catalogue_version,

                  unit_id: findItem.unit_id,
                  unit_name: findItem.unit_name,
                  unit_version: findItem.unit_version,

                  quantity: findItem.quantity,
                };
              }
            }

            // skip jika masih tidak ada catalogue_id
            if (!finalItem.catalogue_id) continue;

            item_request.push({
              catalogue_id: finalItem.catalogue_id,
              catalogue_name: finalItem.catalogue_name,
              catalogue_version: finalItem.catalogue_version,

              unit_id: finalItem.unit_id,
              unit_name: finalItem.unit_name,
              unit_version: finalItem.unit_version,

              created_by: data.created_by,
              request_qty: finalItem.quantity,
            });
          }

          inq.item_request = item_request;

          const UpserInq = await new ServicesInquiries(inq).upsert(tx);

          if (!UpserInq.success) {
            throw new Error(UpserInq.message);
          }
        }

        await this.#createLog(tx, {
          dataLog: data,
          reference: "purchase_order",
          reference_id: data.unique_id,
          action: existingData ? "update" : "add",
          created_by: data.created_by,
          version: +newVersion,
        });

        const find = await tx.purchase_order.findUnique({
          where: { unique_id: data.unique_id },
          include: { purchase_order_item: true, vendor: true, pic: true, address: true },
        });

        // handle notif wa
        // const isNewWaiting = !existingData && data.status === "waiting";
        // const isDraftToWaiting = existingData && existingData.status === "draft" && data.status === "waiting";

        // if (isNewWaiting || isDraftToWaiting) {
        //   const send = await sendWhatsappNotification("purchase_order", find);

        //   console.log(send);
        // }

        const documentsUpsert = await CreateDocument(tx, find.type, data.unique_id, data.created_by);

        return find;
      });

      let notification = false;

      if (upsert.type === "so" && upsert.status === "approve" && (!existingData || existingData.status !== "approve")) {
        notification = true;
      }

      return { success: true, message: upsert, action: existingData ? "update" : "add", notification };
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
      unique_id: data?.vendor_id ?? null,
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

      if (item) {
        item.vendor_id = existingContact.unique_id;
        item.vendor_version = existingContact.version;
      }
    }
  }

  async #upsertMainData(tx, data, version, timestamp) {
    return tx.purchase_order.upsert({
      where: { unique_id: data.unique_id },
      update: { ...data, version, updated_at: timestamp, created_by: undefined },
      create: { ...data, version, created_at: timestamp, updated_at: timestamp },
      include: {
        purchase_order_item: true,
      },
    });
  }

  async #upsertItems(tx, orderId, item) {
    var result = [];
    for (const e of item) {
      if (e.item_id) {
        e.catalogue_id = e.item_id;
      }

      if (e.item_name) {
        e.catalogue_name = e.item_name;
      }

      if (e.item_version) {
        e.catalogue_version = e.item_version;
      }

      if (e.status) {
        e.status = e.status;
      } else {
        e.status = this.status !== "approve" ? this.status : "";
      }

      e.order_id = orderId;
      e.created_by = this.created_by;

      delete e.item_id;
      delete e.item_name;
      delete e.item_version;

      const po_item = new HandlePurchaseOrderItem(e);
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
            catalogue: {
              include: {
                brand: {
                  select: {
                    name: true,
                  },
                },
              },
            },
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

    // if (read.purchase_order_item && read.purchase_order_item.length > 0) {
    //   for (const e of read.purchase_order_item) {
    //     if (e.item_request_trail?.item_request_id) {
    //       const FindRequestTrail = await ItemRequestTrailModel.findMany({
    //         where: {
    //           reference: "po",
    //           reference_id: read.unique_id,
    //           item_request_id: e.item_request_trail.item_request_id,
    //         },
    //       });

    //       e.po_item_request_trail = FindRequestTrail;
    //     }
    //   }
    // }

    await PurchaseOrderRelation(read);

    if (read.people) {
      await FindFilesPeople(read.people);
    }

    await FindApprovedRab(read, "purchase_order");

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
