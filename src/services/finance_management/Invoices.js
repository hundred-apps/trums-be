import TableConfig from "../../config/TableConfig";
import { HelperDeleteFiles, HelperGetFiles } from "../../helper/HelperFiles";
import { HelperInvoiceRefence } from "../../helper/HelperInvoice";
import { HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InvoicesModel from "../../models/finance_management/InvoicesModel";
import ps from "../../models/PrismaModel";
import { ServicesFiles } from "../Files";
import { HandleLog } from "../Log";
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
  customer_id = "";
  customer_name = "";
  customer_version = 0;
  billing_address_id = "";
  billing_address_version = 0;
  invoice_date = 0;
  due_date = 0;
  is_tempo = false;
  account_id = "";
  account_name = "";
  account_version = "";
  payment_term_id = "";
  payment_term_value = 0;
  payment_term_unit = "";
  payment_method = "";
  recipient_bank = "";
  account_bank_name = "";
  account_bank_number = "";
  status = "";
  received_date = 0;
  type = "";
  notes = "";
  created_by = "";
  invoice_items = [];
  files = [];
  reference_transaction = [];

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
      const enrichedData = await HelperInvoiceRefence(existingData);
      const findFiles = await HelperGetFiles("invoices", existingData.unique_id);
      enrichedData.files = findFiles;
      return enrichedData;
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

    const enrichedData = [];
    for (const item of results) {
      const findFiles = await HelperGetFiles("invoices", item.unique_id);
      item.files = findFiles;

      enrichedData.push(await HelperInvoiceRefence(item));
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: enrichedData,
    };
  }

  async upsert() {
    let savedFiles = [];
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { invoice_items, files, reference_transaction, ...data } = this;
    data.version = +newVersion;

    // simpan path untuk rollback jika error
    savedFiles = files;

    if (data.total_amount) data.total_amount = +data.total_amount;
    if (data.invoice_date) data.invoice_date = +data.invoice_date;
    if (data.due_date) data.due_date = +data.due_date;
    if (data.billing_address_version) data.billing_address_version = +data.billing_address_version;
    if (data.payment_term_value) data.payment_term_value = +data.payment_term_value;
    if (data.received_date) data.received_date = +data.received_date;
    if (data.is_tempo) data.is_tempo = data.is_tempo ? JSON.parse(data.is_tempo) : false;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    if (!data.unique_code && !existingData.unique_code) {
      let Ucode = "";
      if (data.type === "out") {
        Ucode = await GenerateUniqueCode("INVOICE");
      } else if (data.type === "in") {
        Ucode = await GenerateUniqueCode("BILL");
      } else {
        throw new Error("Invalid type for invoice (in or out)");
      }
      data.unique_code = Ucode;
    }

    try {
      const upsert = await ps.$transaction(async (tx) => {
        // Handle customer (contact)
        if (data.customer_id) {
          const customer = await tx.contacts.findUnique({ where: { unique_id: data.customer_id } });
          if (!customer) {
            throw new Error(`Customer with ID ${data.customer_id} not found`);
          }
          data.customer_name = data.customer_name || customer.name;
          data.customer_version = +(data.customer_version || customer.version);
        }

        // Handle billing address
        if (data.billing_address_id) {
          const address = await tx.address.findUnique({ where: { unique_id: data.billing_address_id } });
          if (!address) {
            throw new Error(`Address with ID ${data.billing_address_id} not found`);
          }
          data.billing_address_version = +(data.billing_address_version || address.version);
        }

        // Handle payment terms
        if (data.payment_term_id) {
          const paymentTerms = await tx.payment_terms.findUnique({ where: { unique_id: data.payment_term_id } });
          if (!paymentTerms) {
            throw new Error(`Payment terms with ID ${data.payment_term_id} not found`);
          }
          data.payment_term_value = +(data.payment_term_value || paymentTerms.value);
          data.payment_term_unit = data.payment_term_unit || paymentTerms.unit;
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
        if (data.account_id) {
          const findAccount = await tx.accounts.findUnique({ where: { unique_id: data.account_id } });
          if (!findAccount) {
            throw new Error(`invoice error: account_id ${data.account_id} not found`);
          }
          data.account_name = data.account_name || findAccount.name;
          data.account_version = +(data.account_version || findAccount.version);
        }

        // upsert
        const result = await tx.invoices.upsert({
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

        // handle reference_transaction
        await HelperRefrenceTransaction(tx, reference_transaction, data, "invoice");

        if (invoice_items?.length > 0) {
          for (const dataItem of invoice_items) {
            dataItem.invoice_id = result.unique_id;
            dataItem.invoice_version = result.version;
            dataItem.created_by = data.created_by;

            const upsetInvoiceItem = await new ServiceInvoiceItem(dataItem).upsert(tx);
          }
        }

        // handle file
        if (files?.length >= 1) {
          for (const dataFIles of files) {
            const data = {
              reference: "invoices",
              reference_id: result.unique_id,
              filename: dataFIles.filename,
              filename_original: dataFIles.originalname,
              mime_type: dataFIles.mimetype,
              image_path: "/files",
              created_at: generateDate,
            };

            const FilesCreate = await new ServicesFiles(data).upsert(tx);
          }
        }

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

        const findFiles = await HelperGetFiles("invoices", find.unique_id, tx);
        find.files = findFiles;

        return find;
      });

      return {
        success: true,
        message: upsert,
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
