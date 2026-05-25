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
    },
  });

  const invoicesWithDuration = [];
  const durasiList = [];
  let averageDuration = 0;
  const unpaidInvoices = [];

  const today = new Date(); // ← tambahan untuk hitung umur piutang

  for (const invoice of findInvoices) {
    if (invoice.status === "received" || invoice.status === "paid") {
      if (invoice.status === "received") {
        const findLogs = await LogModel.findMany({
          where: {
            reference: "invoices",
            reference_id: invoice.unique_id,
            value: "received",
          },
          orderBy: {
            created_at: "asc",
          },
        });

        const receivedLog = findLogs.find((log) => log.value === "received");
        const receivedAt = receivedLog ? new Date(receivedLog.created_at * 1000) : today;

        const diffMs = Math.abs(today - receivedAt);
        const agingDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        unpaidInvoices.push({
          ...invoice,
          aging_days: agingDays, // ← dihitung dari tanggal status jadi received di log
        });
        continue;
      }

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

  // Sort unpaid: yang paling lama (aging terbesar) di atas
  unpaidInvoices.sort((a, b) => b.aging_days - a.aging_days);

  // Total nominal semua invoice yang belum dibayar
  const totalUnpaidNominal = unpaidInvoices.reduce((sum, inv) => sum + (inv.total_amount ?? 0), 0);

  // Ambil aging_days terlama dari unpaid invoices
  const oldestUnpaidAgingDays = unpaidInvoices.length > 0 ? unpaidInvoices[0].aging_days : 0;

  customer.average_payment_duration = averageDuration;
  customer.total_paid_invoices = durasiList.length;
  customer.total_unpaid_invoices = unpaidInvoices.length;
  customer.total_unpaid_nominal = totalUnpaidNominal;
  customer.oldest_unpaid_aging_days = oldestUnpaidAgingDays;

  return {
    total_invoices: findInvoices.length,
    invoices: invoicesWithDuration,
    average_duration: averageDuration,
    total_paid_invoices: durasiList.length,
    unpaid_invoices: unpaidInvoices,
    total_unpaid_invoices: unpaidInvoices.length,
    total_unpaid_nominal: totalUnpaidNominal,
    oldest_unpaid_aging_days: oldestUnpaidAgingDays,
  };
};
