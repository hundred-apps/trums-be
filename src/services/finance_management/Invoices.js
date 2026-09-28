import TableConfig from "../../config/TableConfig";
import { HelperContacts } from "../../helper/HelperCatalogues";
import { CreateDocument } from "../../helper/HelperDocuments";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelpeInvoiceRelation, HelperInvoiceRefence } from "../../helper/HelperInvoice";
import { FindFilesPeople } from "../../helper/HelperPeople";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import ps from "../../models/PrismaModel";
import { ServicesFiles } from "../Files";
import { HandleLog } from "../Log";
import { ServicePurchaseOrderBank } from "../scm/PurchaseOrderBank";
import { ServicesFilesInvoice } from "./FilesInvoice";
import { ServiceInvoiceItem } from "./InvoiceItem";

const model = InvoicesModel;
const config = TableConfig["invoices"];

export class ServiceInvoices {
  unique_id = "";
  reference = "";
  reference_id = "";
  reference_number = "";
  source_document = "";
  unique_code = "";
  total_amount = 0;
  is_performa = false;
  is_termin = false;

  customer_id = "";
  customer_name = "";
  customer_version = 0;
  vendor_id = "";
  vendor_name = "";
  vendor_version = 0;
  vendor_address_id = "";
  vendor_address_version = "";

  pic_id = "";
  pic_name = "";
  pic_version = 0;

  approved_by_id = "";
  approved_by_name = "";
  approved_by_version = 0;

  billing_address_id = "";
  billing_address_version = 0;
  invoice_date = 0;
  due_date = 0;
  is_tempo = false;
  account_id = "";
  account_name = "";
  account_version = "";
  payment_term = "";
  payment_term_id = "";
  payment_method = "";
  recipient_bank = "";
  account_bank_name = "";
  account_bank_number = "";
  status = "";
  received_date = 0;
  subtotal = 0;
  paid_amount = 0;
  type = "";
  notes = "";
  decision_note = "";
  subject = "";
  created_by = "";
  invoice_items = [];
  files = [];
  type_file = "";
  reference_transaction = [];
  purchase_order_bank = [];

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
      await HelpeInvoiceRelation(existingData);

      const FilesPeople = await FindFilesPeople(existingData.people);

      return existingData;
    } else {
      return false;
    }
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    const totalData = await model.count({ where: filter });

    const results = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });

    for (const item of results) {
      await HelpeInvoiceRelation(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: results,
    };
  }

  async upsert(tx) {
    let savedFiles = [];
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { invoice_items, files, reference_transaction, purchase_order_bank, type_file, ...data } = this;
    data.version = +newVersion;
    let Ucode = "";

    // simpan path untuk rollback jika error
    savedFiles = files;

    if (data.subtotal) data.subtotal = +data.subtotal;
    if (data.total_amount) data.total_amount = +data.total_amount;
    if (data.invoice_date) data.invoice_date = +data.invoice_date;
    if (data.due_date) data.due_date = +data.due_date;
    if (data.billing_address_version) data.billing_address_version = +data.billing_address_version;
    if (data.received_date) data.received_date = +data.received_date;
    if (data.is_tempo) data.is_tempo = data.is_tempo ? JSON.parse(data.is_tempo) : false;
    if (data.is_performa) data.is_performa = JSON.parse(data.is_performa);
    if (data.is_termin) data.is_termin = JSON.parse(data.is_termin);
    if (data.vendor_version) data.vendor_version = +data.vendor_version;
    if (data.customer_version) data.customer_version = +data.customer_version;
    if (data.paid_amount) data.paid_amount = +data.paid_amount;
    if (data.vendor_address_version) data.vendor_address_version = +data.vendor_address_version;
    if (data.account_version) data.account_version = +data.account_version;
    if (data.approved_by_version) data.approved_by_version = +data.approved_by_version;
    if (data.pic_version) data.pic_version = +data.pic_version;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    try {
      // const upsert = await ps.$transaction(async (tx) => {
      // handle unique_code

      // invoice performa yang diubah jadi invoice biasa -> prefix wajib di regenerate
      const isPerformaOff = data.is_performa === false || data.is_performa === null;
      const isPerformaToInvoice = !!existingData?.is_performa && isPerformaOff;

      if (!existingData || !existingData?.is_performa || isPerformaToInvoice) {
        const statusPrefixMap = {
          draft: "DRAFT-INV/TMP",
          // performa: "PERFM-INV/TMP",
        };

        const type = existingData ? existingData.type : data.type;

        // prefix lama
        const oldCode = existingData?.unique_code || "";

        let newPrefix;

        // ✅ kondisi khusus
        if (type === "in" && data.status === "draft") {
          newPrefix = "DRAFT-BILL/TMP";
        } else {
          // default dari map
          newPrefix = statusPrefixMap[data.status];

          if (!newPrefix) {
            newPrefix = type === "out" ? "INV/TMP" : "BILL/TMP";
          }
        }

        newPrefix = newPrefix.toUpperCase();

        // cek apakah prefix berubah
        const isPrefixChanged = !oldCode.startsWith(newPrefix);

        const shouldRegenerate = (!data.unique_code && !existingData.unique_code) || isPrefixChanged;

        if (shouldRegenerate) {
          data.unique_code = await generatePricetagCode(tx.invoices, newPrefix);
        }
      }

      if (!existingData && data.is_performa) {
        data.unique_code = await generatePricetagCode(tx.invoices, `PERFM-INV/TMP`.toUpperCase());
      }
      // END HANDLE UNIQUE CODE

      // Handle customer (contact)
      if (data.customer_id || data.customer_name) {
        const upsertVendor = await HelperContacts(tx, data, "customer");
      }

      // Handle vendor (contact)
      if (data.vendor_id || data.vendor_name) {
        const upsertVendor = await HelperContacts(tx, data, "vendor");
      }

      // Handle billing address
      if (data.billing_address_id) {
        const address = await tx.address.findUnique({ where: { unique_id: data.billing_address_id } });
        if (!address) {
          throw new Error(`billing address with ID ${data.billing_address_id} not found`);
        }
        data.billing_address_version = +(data.billing_address_version || address.version);
      }

      // Handle vendor address
      if (data.vendor_address_id) {
        const address = await tx.address.findUnique({ where: { unique_id: data.vendor_address_id } });
        if (!address) {
          throw new Error(`vendor address with ID ${data.vendor_address_id} not found`);
        }
        data.vendor_address_version = +(data.vendor_address_version || address.version);
      }

      // Handle bank
      if (data.recipient_bank) {
        const findBank = await tx.bank_accounts.findUnique({ where: { unique_id: data.recipient_bank } });
        if (!findBank) {
          throw new Error(`Bank Account with ID ${data.recipient_bank} not found`);
        }
        data.account_bank_name = data.account_bank_name || findBank.account_name;
        data.account_bank_number = data.account_bank_number || findBank.account_number;
      }

      // Handle account
      if (data.account_id && !existingData) {
        const findAccount = await tx.accounts.findUnique({ where: { unique_id: data.account_id } });
        if (!findAccount) {
          throw new Error(`invoice error: account_id ${data.account_id} not found`);
        }
        data.account_name = data.account_name || findAccount.name;
        data.account_version = +(data.account_version || findAccount.version);
      }

      if (data.payment_term_id && !existingData) {
        const findAccount = await validateEntity(tx, "payment_terms", data.payment_term_id, "payment term");
      }

      if (data.pic_id && !existingData) {
        const findPic = await validateEntity(tx, "contacts", data.pic_id, "PIC");

        data.pic_name = data.pic_name || findPic.name;
        data.pic_version = +(data.pic_version || findPic.version);
      }

      // handle status
      if (data.status === "approved") {
        const approved = data.approved_by_id ? data.approved_by_id : data.created_by;

        const FindPeople = await validateEntity(tx, "people", approved, "Approved");

        data.approved_by_id = FindPeople.unique_id;
        data.approved_by_name = data.approved_by_name ? data.approved_by_name : FindPeople.name;
        data.approved_by_version = data.approved_by_version ? +data.approved_by_version : +FindPeople.version;
      }

      if (data.approved_by_id && !existingData) {
        const FindPeople = await validateEntity(tx, "people", data.approved_by_id, "Approved");

        data.approved_by_name = data.approved_by_name ? data.approved_by_name : FindPeople.name;
        data.approved_by_version = data.approved_by_version ? +data.approved_by_version : +FindPeople.version;
      }

      // upsert
      const result = await tx.invoices.upsert({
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
        throw new Error(`Failed to upsert  ${result}`);
      }

      // handle po bank
      if (purchase_order_bank && purchase_order_bank?.length > 0) {
        for (const bank of purchase_order_bank) {
          bank.created_by = data.created_by;
          bank.reference = bank.reference ?? "invoice";
          bank.reference_id = bank.reference_id ? bank.reference_id : result.unique_id;

          const po_bank = await new ServicePurchaseOrderBank(bank).upsert(tx);
        }
      }

      // handle reference_transaction
      await HelperRefrenceTransaction(tx, reference_transaction, data, "invoice");

      if (invoice_items && invoice_items?.length > 0) {
        for (const dataItem of invoice_items) {
          dataItem.invoice_id = result.unique_id;
          dataItem.invoice_version = result.version;
          dataItem.created_by = data.created_by;

          const upsetInvoiceItem = await new ServiceInvoiceItem(dataItem).upsert(tx);
        }
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "invoices", type_file);

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "invoices",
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

      const find = await tx.invoices.findUnique({ where: { unique_id: result.unique_id }, include: config.includes });

      // });
      var notification = false;

      if (!existingData) {
        notification = true;
      }

      await CreateDocument(tx, "invoice", find.unique_id, data.created_by);

      return {
        success: true,
        message: find,
        notification,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`invoice error : Failed to upsert  ${error}`);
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

    const DeleteFiles = await HelperDeleteFiles("invoices", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
