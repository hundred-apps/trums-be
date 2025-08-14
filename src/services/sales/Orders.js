import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import ps from "../../models/PrismaModel";
import OrdersModel from "../../models/sales/OrdersModel";
import { HandleLog } from "../Log";

const model = OrdersModel;
const config = TableConfig["orders"];

export class ServicesOrders {
  unique_id = "";
  unique_code = "";
  order_date = 0;
  customer_id = 0;
  customer_name = "";
  customer_version = 0;
  delivery_address_id = "";
  delivery_address_version = 0;
  billing_address_id = "";
  billing_address_version = 0;
  payment_method = "";
  is_tempo = false;
  payment_term_id = "";
  payment_term_value = "";
  payment_term_unit = "";
  total_amount = 0;
  status = "";
  created_by = "";
  order_items = [];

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

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { order_items, ...data } = this;
    data.version = +newVersion;

    if (!existingData) {
      if (!data.order_date) data.order_date = generateDate;
    }

    if (!data.unique_id) {
      const uid = await GenerateString();
      data.unique_id = uid;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const uCode = await GenerateUniqueCode("ORDER");
      data.unique_code = uCode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // Handle customer
      if (data.customer_id) {
        const findCustomer = await tx.contacts.findUnique({ where: { unique_id: data.customer_id } });
        if (!findCustomer) {
          throw new Error(`Customer with ID ${data.customer_id} not found`);
        }
        data.customer_name = data.customer_name || findCustomer.name;
        data.customer_version = +(data.customer_version || findCustomer.version);
      }

      // Handle delivery address
      if (data.delivery_address_id) {
        const findDelivery = await tx.address.findUnique({ where: { unique_id: data.delivery_address_id } });
        if (!findDelivery) {
          throw new Error(`Delivery address with ID ${data.delivery_address_id} not found`);
        }
        data.delivery_address_version = +(data.delivery_address_version || findDelivery.version);
      }

      // Handle billing address
      if (data.billing_address_id) {
        const findDelivery = await tx.address.findUnique({ where: { unique_id: data.billing_address_id } });
        if (!findDelivery) {
          throw new Error(`Billing address with ID ${data.billing_address_id} not found`);
        }
        data.billing_address_version = +(data.billing_address_version || findDelivery.version);
      }

      // Handle payment term
      if (data.payment_term_id) {
        const findPaymentTerm = await tx.payment_terms.findUnique({ where: { unique_id: data.payment_term_id } });
        if (!findPaymentTerm) {
          throw new Error(`payment term with ID ${data.payment_term_id} not found`);
        }
        data.payment_term_unit = data.payment_term_unit || findPaymentTerm.unit;
        data.payment_term_value = data.payment_term_value || findPaymentTerm.value;
      }

      // upsert
      const result = await tx.orders.upsert({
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
        include: config.includes,
      });

      if (!result) {
        throw new Error(`Failed to upsert  ${result}`);
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "orders",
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

      return result;
    });

    return {
      success: true,
      message: upsert,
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
