import TableConfig from "../../config/TableConfig";
import {
  CanvassingRelation,
  FindApprovedRab,
  FindRequestRab,
  GetInquirySource,
  GetReferenceCanvassing,
} from "../../helper/HelperCanvassing";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { FindFilesPeople } from "../../helper/HelperPeople";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { validateEntity } from "../../libs/ValidityEntity";
import ContactModel from "../../models/ContactModel";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import LogModel from "../../models/LogModel";
import ps from "../../models/PrismaModel";
import CanvassingModel from "../../models/scm/CanvassingModel";
import { ServicesInquiries } from "../inventory_management/Inquiries";
import { HandleLog } from "../Log";
import { ServicePaymentTerms } from "../PaymentTerms";
import { ServicePriceTag } from "../Pricetag";
import { ServicesCanvassingItem } from "./CanvassingItem";
import { ServiceCanvassingItemVendorSummery } from "./CanvassingItemVendorSummery";

const model = CanvassingModel;
const config = TableConfig["canvassing"];

export class ServicesCanvassing {
  unique_id = "";
  unique_code = "";
  source_document = "";
  reference = "";
  reference_id = "";
  delivery_method = "";
  delivery_description = "";

  description = "";
  status = "";
  payment_term = "";
  tempo_value = 0;
  tempo_unit = "";
  address_id = "";
  address_version = 0;
  status_cek = "";
  checked_at = 0;
  checked_by = "";
  expired_price = 0;
  note = "";
  version = 0;
  created_by = "";
  canvassing_item = [];
  files = [];
  type_file = "";
  reference_transaction = [];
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

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

    if (existingData) {
      await CanvassingRelation(existingData);
      await FindRequestRab(existingData);
      await FindApprovedRab(existingData);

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

    const enrichedData = [];
    for (const item of get) {
      await CanvassingRelation(item);

      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert(tx) {
    let savedFiles = [];
    const [newVersion, generateDate, existingData] = await Promise.all([
      this.#newVersion(),
      GenerateDate(),
      this.get(),
    ]);

    // setup data
    const {
      canvassing_items,
      files,
      type_file,
      canvassing_items_vendor_summery,
      reference_transaction,
      payment_terms,
      ...dataWithOutItem
    } = this;
    dataWithOutItem.unique_id ||= await GenerateString();

    // simpan path untuk rollback jika error
    savedFiles = files;

    if (dataWithOutItem.tempo_value) dataWithOutItem.tempo_value = +dataWithOutItem.tempo_value;
    if (dataWithOutItem.address_version) dataWithOutItem.address_version = +dataWithOutItem.address_version;
    if (dataWithOutItem.expired_price) dataWithOutItem.expired_price = +dataWithOutItem.expired_price;
    if (dataWithOutItem.checked_at) dataWithOutItem.checked_at = +dataWithOutItem.checked_at;

    if (dataWithOutItem?.status_cek === "progress") {
      if (!dataWithOutItem.checked_at) dataWithOutItem.checked_at = await generateDate;
      if (!dataWithOutItem.checked_by) dataWithOutItem.checked_by = await dataWithOutItem.created_by;
    }

    // transaction
    // return ps.$transaction(async (tx) => {
    try {
      if (!dataWithOutItem.unique_code && !existingData.unique_code) {
        const Ucode = await generatePricetagCode(tx.canvassing, `CVS/TMP`.toUpperCase());
        dataWithOutItem.unique_code = Ucode;
      }

      // handle address
      if (dataWithOutItem.address_id && !existingData) {
        const findAddress = await validateEntity(tx, "address", dataWithOutItem.address_id, "address");
        if (findAddress)
          dataWithOutItem.address_version = dataWithOutItem.address_version
            ? +dataWithOutItem.address_version
            : findAddress.version;
      }

      // handle reference
      if (dataWithOutItem.reference && !existingData) {
        if (dataWithOutItem.reference_id) {
          const findReference = await validateEntity(
            tx,
            "purchase_order",
            dataWithOutItem.reference_id,
            dataWithOutItem.reference,
          );
        }
      }

      const result = await tx.canvassing.upsert({
        where: { unique_id: dataWithOutItem.unique_id },
        update: { ...dataWithOutItem, updated_at: generateDate, version: +newVersion, created_by: undefined },
        create: { ...dataWithOutItem, created_at: generateDate, updated_at: generateDate, version: +newVersion },
        include: {
          canvassing_item: true,
        },
      });

      if (!result) throw new Error(`Failed to upsert ${result}`);

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, dataWithOutItem, "canvassing");

      // handle file
      await HelperInsertFiles(tx, files, result, "canvassing", type_file);

      // handle canvassing_items
      if (canvassing_items?.length > 0) {
        const baseData = {
          canvassing_id: dataWithOutItem.unique_id,
          created_by: dataWithOutItem.created_by,
        };

        const catalogueMap = new Map();
        const equivalentItems = [];

        // First pass: process request items and collect equivalent items
        for (const item of canvassing_items) {
          Object.assign(item, baseData);

          if (item.type_item === "request") {
            const upsertCanvasItem = await new ServicesCanvassingItem(item).upsert(tx);
            catalogueMap.set(upsertCanvasItem.message.catalogue_id, upsertCanvasItem.message.unique_id);
          } else if (item.type_item === "equivalent") {
            equivalentItems.push(item);
          } else {
            // Items without type_item or other types
            await new ServicesCanvassingItem(item).upsert(tx);
          }
        }

        if (equivalentItems.length > 0) {
          // Second pass: process equivalent items
          for (const item of equivalentItems) {
            if (catalogueMap.has(item.equivalent_id)) {
              item.equivalent_id = catalogueMap.get(item.equivalent_id);
            }
            await new ServicesCanvassingItem(item).upsert(tx);
          }
        }
      }

      // handle canvassing_items_vendor_summery
      if (canvassing_items_vendor_summery && canvassing_items_vendor_summery?.length > 0) {
        for (const item_summery of canvassing_items_vendor_summery) {
          item_summery.canvassing_id = dataWithOutItem.unique_id;
          item_summery.created_by = dataWithOutItem.created_by;

          const UpsertItemSummery = await new ServiceCanvassingItemVendorSummery(item_summery).upsert(tx);
        }
      }

      if (payment_terms && payment_terms.length > 0) {
        for (let i = 0; i < payment_terms.length; i++) {
          const term = payment_terms[i];
          term.reference = "rab";
          term.reference_id = result.unique_id;
          term.created_by = dataWithOutItem.created_by;
          term.order = i + 1; // urutan mulai dari 1

          const servicePaymentTerms = new ServicePaymentTerms(term);
          const upsertTerm = await servicePaymentTerms.upsert(tx);
        }
      }

      if (dataWithOutItem.source_document) {
        const findSourceDocument = await tx.inquiries.findFirst({
          where: { unique_code: dataWithOutItem.source_document },
        });

        if ((findSourceDocument && dataWithOutItem.status === "rab") || dataWithOutItem.status === "canvassing") {
          const updateInquiries = await new ServicesInquiries({
            unique_id: findSourceDocument.unique_id,
            status: dataWithOutItem.status,
          }).upsert(tx);
          if (!updateInquiries.success)
            throw new Error(`Failed to update source document ${dataWithOutItem.source_document}`);
        }
      }

      // generate penawaran
      const finalStatus = dataWithOutItem.status ?? existingData.status;

      // if (dataWithOutItem.status === "cancel") {
      //   const findPricetagExisting = await tx.pricetag.findFirst({
      //     where: {
      //       reference: "canvassing",
      //       reference_id: existingData.reference,
      //       reference_version: existingData.version,
      //     },
      //   });

      //   console.log({
      //     reference: "canvassing",
      //     reference_id: existingData.unique_id,
      //     reference_version: existingData.version,
      //   });

      //   if (findPricetagExisting) {
      //     const hapusData = { unique_id: findPricetagExisting.unique_id, created_by: dataWithOutItem.created_by };
      //     const hapus = await HelperDelete(tx, "pricetag", hapusData, ["pricetag_item"]);

      //     console.log("TERHAPUS ", hapus);
      //   }
      // }

      // hanya saat berubah jadi done
      if (finalStatus === "done" && existingData.status !== "done") {
        const findInq = await tx.inquiries.findFirst({
          where: {
            unique_code: dataWithOutItem.source_document ?? existingData.source_document,
          },
        });

        if (!findInq) {
          throw new Error("inquiry not found");

          if (!findInq?.request_to_id) {
            throw new Error("request to id not found in inquiry");
          }
        }

        const findTiyasa = await tx.contacts.findFirst({
          where: {
            name: {
              contains: "tiyasa makmur perkasa",
            },
            is_company: true,
          },
        });

        if (!findTiyasa) {
          throw new Error("pt tiyasa not found");
        }

        const DataPricetag = {
          reference: "canvassing",
          reference_id: result.unique_id,
          reference_version: result.version,
          // start_date: generateDate,
          end_date: existingData.expired_price,

          owner_id: findTiyasa.unique_id,

          type: "out",
          category: "penawaran",

          to_id: findInq.request_to_id,
          to_version: findInq.request_to_version,

          pic_id: findInq.request_by_id,
          pic_version: findInq.request_by_version,

          created_by: dataWithOutItem.created_by,

          pricetag_item: [],
        };

        const pricetag_item = [];

        for (const item of canvassing_items) {
          for (const vendor of item.canvassing_vendor) {
            if (vendor.status !== "selected") continue;

            const vendorDetail = await tx.canvassing_vendor.findUnique({
              where: { unique_id: vendor.unique_id },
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
            });

            if (!vendorDetail?.catalogue_id) continue;

            pricetag_item.push({
              catalogue_id: vendorDetail.catalogue_id,
              catalogue_name: vendorDetail.catalogue.name,
              catalogue_version: vendorDetail.catalogue_version,

              unit_id: vendorDetail.unit_id,
              unit_name: vendorDetail.unit_name,
              unit_version: vendorDetail.unit_version,

              reference: "canvassing_item",
              reference_id: item.unique_id,

              price: vendorDetail.selling_price,
              quantity: vendorDetail.quantity,
            });
          }
        }

        DataPricetag.pricetag_item = pricetag_item;

        if (existingData.payment_terms && existingData.payment_terms.length > 0) {
          let paymentTerm = [];
          for (const payment of existingData.payment_terms) {
            const dataPayment = {
              name: payment?.name,
              value: payment?.value,
              unit: payment?.unit,
              term_of_payment: payment?.term_of_payment,
              duration: payment?.duration,
              order: payment.order,
            };

            paymentTerm.push(dataPayment);
          }

          DataPricetag.payment_terms = paymentTerm;
        }

        const UpsertPricetag = await new ServicePriceTag(DataPricetag).upsert(tx);

        // console.log(UpsertPricetag);

        if (!UpsertPricetag.success) throw new Error(`Failed to generate pricetag from canvassing ${result.unique_id}`);
      }

      const logData = {
        dataLog: dataWithOutItem,
        reference: "canvassing",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataWithOutItem.created_by,
        version: +newVersion,
      };

      const insertLog = await new HandleLog(logData).create(tx.logs);
      if (!insertLog?.success) throw new Error(insertLog.message);

      const find = await tx.canvassing.findUnique({
        where: { unique_id: dataWithOutItem.unique_id },
        include: config.includes,
      });

      return {
        success: true,
        message: find,
        action: existingData ? "update" : "add",
        status_before: existingData ? existingData.status : false,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`canvassing error : Failed to upsert  ${error.message}`);
    }
    // });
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

    const DeleteFiles = await HelperDeleteFiles("canvassing", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
