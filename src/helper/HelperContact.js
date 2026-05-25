import InvoicesModel from "../models/finance_management/InvoicesModel";
import LogModel from "../models/LogModel";
import { ServiceContact } from "../services/Contact";

export const UpsertContactPic = async (tx, data) => {
  delete data.id;

  const upsertPic = await new ServiceContact(data).upsert(tx);

  if (!upsertPic.success) throw new Error("error upsert PIC");

  return upsertPic;
};

export const getInvoicePaymentDuration = async (customer) => {
  const findInvoices = await InvoicesModel.findMany({
    where: {
      customer_id: customer.unique_id,
      // status: {
      //   in: ["received", "paid"],
      // },
    },
  });

  const invoicesWithDuration = [];
  const durasiList = [];
  let averageDuration = 0;

  for (const invoice of findInvoices) {
    if (invoice.status === "received" || invoice.status === "paid") {
      const findLogs = await LogModel.findMany({
        where: {
          reference: "invoices",
          reference_id: invoice.unique_id,
          OR: [{ value: "received" }, { value: "paid" }],
        },
        orderBy: {
          created_at: "asc",
        },
      });

      const receivedLog = findLogs.find((log) => log.value === "received");
      const paidLog = findLogs.find((log) => log.value === "paid");

      if (receivedLog && paidLog) {
        const receivedAt = new Date(receivedLog.created_at * 1000);
        const paidAt = new Date(paidLog.created_at * 1000);

        const diffMs = Math.abs(paidAt - receivedAt);
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        durasiList.push(diffMs);

        invoicesWithDuration.push({
          ...invoice,
          payment_duration: diffDays,
        });
      } else {
        invoicesWithDuration.push({
          ...invoice,
          payment_duration: null,
        });
      }
    } else {
      invoicesWithDuration.push({
        ...invoice,
        payment_duration: null,
      });
    }

    if (durasiList.length > 0) {
      const avgMs = durasiList.reduce((total, value) => total + value, 0) / durasiList.length;

      averageDuration = Math.floor(avgMs / (1000 * 60 * 60 * 24));
    }
  }

  customer.average_payment_duration = await averageDuration;
  customer.total_paid_invoices = await durasiList.length;

  return {
    invoices: invoicesWithDuration,
    average_duration: averageDuration,
    total_paid_invoices: durasiList.length,
  };
};
