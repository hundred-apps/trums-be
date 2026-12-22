import ExcelJS from "exceljs";
import ps from "../../models/PrismaModel";
import { addInvoicedRows, inquiryFields } from "./PurchaseRequestInvoiceLinks";

const wibOffsetMs = 7 * 60 * 60 * 1000;
const active = { OR: [{ is_deleted: false }, { is_deleted: null }] };
const addressFields = { street: true, village: true, city: true, regency: true, province: true, codepos: true };
const vendorAddress = { where: { type: "invoice" }, select: addressFields, orderBy: { id: "asc" }, take: 1 };
const vendorFields = { name: true, address: vendorAddress };
const orderFields = {
  unique_id: true,
  unique_code: true,
  vendor_id: true,
  vendor_name: true,
  pic_name: true,
  pic: { select: { name: true } },
};
const trailFields = { unique_id: true, reference: true, reference_id: true, quantity: true, is_deleted: true };
const itemFields = {
  catalogue_name: true,
  unit_name: true,
  catalogue: { select: { unique_code: true, name: true } },
  unit: { select: { name: true } },
};
const requestFields = { unique_id: true, unique_code: true, source_document: true, requester: { select: { name: true } } };
const purchaseOrders = { OR: [{ type: "po" }, { type: null }] };
const billFields = {
  unique_id: true,
  unique_code: true,
  bill_date: true,
  vendor_id: true,
  vendor_name: true,
  payment_method: true,
  address: { select: addressFields },
};
const purchaseItemFields = {
  ...itemFields,
  unique_id: true,
  order_id: true,
  vendor_id: true,
  vendor_name: true,
  pr_item_request_trail: {
    select: { ...trailFields, item_request: { select: { inquiry: { select: inquiryFields } } } },
  },
  item_request_trail: {
    select: {
      ...trailFields,
      item_request: {
        select: {
          inquiry: { select: inquiryFields },
          item_request_trail: {
            where: { ...active, reference: "pr" },
            select: trailFields,
            take: 2,
          },
        },
      },
    },
  },
};

function getRequestTrail(item, orderId) {
  const prTrail = item?.pr_item_request_trail;
  const trail = prTrail || item?.item_request_trail;
  if (!trail || trail.is_deleted) return null;
  if (trail.reference === "pr") return trail;

  // Data lama bisa mencatat trail PO tanpa menyimpan relasi langsung ke trail PR.
  const candidates = trail.item_request?.item_request_trail;
  if (!prTrail && trail.reference === "po" && trail.reference_id === orderId && candidates?.length === 1) {
    return { ...candidates[0], item_request: trail.item_request };
  }
  return null;
}

function formatAddress(address) {
  return [address?.street, address?.village, address?.city, address?.regency, address?.province, address?.codepos]
    .filter(Boolean)
    .join(", ");
}

async function getVendorContacts(vendorIds) {
  if (!vendorIds.size) return new Map();

  const contacts = await ps.contacts.findMany({
    where: { unique_id: { in: [...vendorIds] } },
    select: { unique_id: true, ...vendorFields, parent: { select: vendorFields } },
  });
  return new Map(contacts.map((contact) => [contact.unique_id, contact]));
}

function collectReportRow(reportRows, { payment, bill, detail, item, order, request, contact, trail, vendorId }) {
  const transaction = payment?.expense.transaction;
  const picName =
    !order?.vendor_id || order.vendor_id === vendorId ? order?.pic?.name?.trim() || order?.pic_name?.trim() : null;
  const address = bill?.address || contact?.address[0] || contact?.parent?.address[0];

  const values = {
    billDate: bill?.bill_date ? new Date(bill.bill_date * 1000 + wibOffsetMs) : null,
    date: transaction ? new Date(transaction.date * 1000 + wibOffsetMs) : null,
    payment: transaction?.unique_code || transaction?.unique_id,
    method: transaction ? transaction.payment_method || bill?.payment_method : null,
    requester: request?.requester?.name,
    vendor: contact?.parent?.name || bill?.vendor_name || contact?.name || item?.vendor_name || order?.vendor_name,
    address: formatAddress(address),
    contact: picName,
    pr: request?.unique_code || request?.unique_id,
    po: order?.unique_code || order?.unique_id,
    bill: bill?.unique_code || bill?.unique_id,
    catalogue: item?.catalogue?.unique_code,
    item: detail?.item_name || item?.catalogue_name || item?.catalogue?.name,
    unit: item?.unit_name || item?.unit?.name,
    quantity: detail?.quantity,
    unitPrice: detail?.unit_price,
    itemAmount: detail?.amount,
    requested: trail?.quantity,
    paymentStatus: bill
      ? payment ? "Pembayaran tercatat" : "Pembayaran belum tercatat"
      : "Bill belum tercatat",
  };
  reportRows.push({
    values,
    payment,
    billItemId: detail?.id,
    inquiry: trail?.item_request?.inquiry,
    sourceDocument: request?.source_document,
  });
}

async function addPaymentRows(reportRows, expenses, uid, recorded) {
  const billIds = [...new Set(expenses.map((expense) => expense.reference_id))];
  const bills = await ps.bills.findMany({
    where: { unique_id: { in: billIds } },
    select: {
      ...billFields,
      purchase_order: { select: orderFields },
      bill_item: {
        where: active,
        orderBy: { id: "asc" },
        include: {
          purchase_order_item: { select: { ...purchaseItemFields, purchase_order: { select: orderFields } } },
        },
      },
    },
  });
  const billsById = new Map(bills.map((bill) => [bill.unique_id, bill]));
  const rows = [];
  const requestIds = new Set();
  const vendorIds = new Set();
  for (const expense of expenses) {
    const bill = billsById.get(expense.reference_id);
    if (!bill) continue;

    const payment = { expense, amount: expense.amount };
    const details = bill.bill_item;
    for (const detail of details.length ? details : [null]) {
      const item = detail?.purchase_order_item;
      const order = item?.purchase_order || bill.purchase_order;
      const trail = getRequestTrail(item, item?.order_id || order?.unique_id);
      const requestId = trail?.reference_id;
      if (uid && requestId !== uid) continue;

      const partyId = expense.party === "contacts" ? expense.party_id : null;
      const vendorId = bill.vendor_id || item?.vendor_id || order?.vendor_id || partyId;
      if (requestId) requestIds.add(requestId);
      if (vendorId) vendorIds.add(vendorId);
      rows.push({ payment, bill, detail, item, order, trail, requestId, vendorId });
    }
  }
  if (!rows.length) return;

  const [requests, contactsById] = await Promise.all([
    ps.purchase_request.findMany({
      where: { unique_id: { in: [...requestIds] } },
      select: requestFields,
    }),
    getVendorContacts(vendorIds),
  ]);
  const requestsById = new Map(requests.map((request) => [request.unique_id, request]));

  for (const row of rows) {
    if (row.detail) recorded.billItems.add(row.detail.id);
    if (row.trail) recorded.trails.add(row.trail.unique_id);
    collectReportRow(reportRows, {
      ...row,
      request: requestsById.get(row.requestId),
      contact: contactsById.get(row.vendorId),
    });
  }
}

async function addApprovedRequestRows(reportRows, requests, recorded) {
  const requestsById = new Map(requests.map((request) => [request.unique_id, request]));
  const trails = await ps.item_request_trail.findMany({
    where: { ...active, reference: "pr", reference_id: { in: [...requestsById.keys()] } },
    select: {
      ...trailFields,
      item_request_id: true,
      item_request: { select: { ...itemFields, inquiry: { select: inquiryFields } } },
    },
    orderBy: [{ created_at: "asc" }, { unique_id: "asc" }],
  });
  const trailIds = trails.map((trail) => trail.unique_id);
  const sourceItemIds = [...new Set(trails.map((trail) => trail.item_request_id).filter(Boolean))];
  const orderItems = await ps.purchase_order_item.findMany({
    where: {
      AND: [active],
      purchase_order: { is: purchaseOrders },
      OR: [
        { pr_item_request_trail_id: { in: trailIds } },
        {
          pr_item_request_trail_id: null,
          OR: [
            { item_request_trail_id: { in: trailIds } },
            { item_request_trail: { is: { ...active, reference: "po", item_request_id: { in: sourceItemIds } } } },
          ],
        },
      ],
    },
    select: {
      ...purchaseItemFields,
      purchase_order: { select: orderFields },
      bill_item: {
        where: { ...active, bills: { isNot: null } },
        orderBy: { id: "asc" },
        select: {
          id: true,
          item_name: true,
          quantity: true,
          unit_price: true,
          amount: true,
          bills: { select: billFields },
        },
      },
    },
    orderBy: { id: "asc" },
  });

  const orderedTrails = new Set();
  const vendorIds = new Set();
  const rows = [];
  for (const item of orderItems) {
    const order = item.purchase_order;
    const trail = getRequestTrail(item, order.unique_id);
    const request = requestsById.get(trail?.reference_id);
    if (!request) continue;

    orderedTrails.add(trail.unique_id);
    for (const detail of item.bill_item.length ? item.bill_item : [null]) {
      if (detail && recorded.billItems.has(detail.id)) continue;

      const bill = detail?.bills;
      const vendorId = bill?.vendor_id || item.vendor_id || order.vendor_id;
      if (vendorId) vendorIds.add(vendorId);
      rows.push({ request, trail, item, order, bill, detail, vendorId });
    }
  }

  const contactsById = await getVendorContacts(vendorIds);
  for (const row of rows) {
    collectReportRow(reportRows, { ...row, contact: contactsById.get(row.vendorId) });
  }
  for (const trail of trails) {
    if (orderedTrails.has(trail.unique_id) || recorded.trails.has(trail.unique_id)) continue;

    collectReportRow(reportRows, { request: requestsById.get(trail.reference_id), trail, item: trail.item_request });
  }
  const requestsWithItems = new Set(trails.map((trail) => trail.reference_id));
  for (const request of requests) {
    if (!requestsWithItems.has(request.unique_id)) collectReportRow(reportRows, { request });
  }
}

export async function getPurchaseRequestExport(uid, fileOrigin) {
  if (uid && !(await ps.purchase_request.findUnique({ where: { unique_id: uid }, select: { unique_id: true } }))) {
    return null;
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Realisasi Pembelian", { views: [{ state: "frozen", ySplit: 1 }] });
  const reportRows = [];
  sheet.columns = [
    { header: "Nomor Invoice", key: "invoice", width: 28 },
    { header: "Nomor SO", key: "so", width: 24 },
    { header: "Nomor Inquiry", key: "inquiry", width: 24 },
    { header: "Nomor PR", key: "pr", width: 24 },
    { header: "Nomor PO", key: "po", width: 24 },
    { header: "Tanggal Bayar (WIB)", key: "date", width: 22, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Nomor Pembayaran", key: "payment", width: 26 },
    { header: "Metode Bayar", key: "method", width: 16 },
    { header: "Nominal Dibayar", key: "paid", width: 22, style: { numFmt: "#,##0.00" } },
    { header: "Pemohon", key: "requester", width: 27 },
    { header: "Vendor / Tempat Beli", key: "vendor", width: 34 },
    { header: "Alamat Vendor", key: "address", width: 48 },
    { header: "Kontak Vendor", key: "contact", width: 38 },
    { header: "Nomor Tagihan", key: "bill", width: 24 },
    { header: "Tanggal Bill (WIB)", key: "billDate", width: 22, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Kode Barang", key: "catalogue", width: 20 },
    { header: "Nama Barang", key: "item", width: 44 },
    { header: "Satuan", key: "unit", width: 14 },
    { header: "Qty Ditagih", key: "quantity", width: 20 },
    { header: "Harga Satuan", key: "unitPrice", width: 19, style: { numFmt: "#,##0.00" } },
    { header: "Nilai Item Tagihan", key: "itemAmount", width: 25, style: { numFmt: "#,##0.00" } },
    { header: "Qty Diminta", key: "requested", width: 15 },
    { header: "Status Pembayaran", key: "paymentStatus", width: 31 },
    { header: "Lampiran Invoice", key: "invoiceAttachment", width: 42 },
  ];
  sheet.getRow(1).font = { bold: true };

  const now = Date.now();
  const year = new Date(now + wibOffsetMs).getUTCFullYear();
  const from = (Date.UTC(year, 0, 1) - wibOffsetMs) / 1000;
  const until = Math.floor(now / 1000);
  const batchSize = 250;
  const recorded = { billItems: new Set(), trails: new Set() };
  let cursor;
  while (true) {
    const expenses = await ps.transaction_items.findMany({
      where: {
        ...active,
        transaction: { is: { type: "expense", date: { gte: from, lte: until } } },
        reference: "bill",
        reference_id: { not: null },
        amount: { gt: 0 },
      },
      select: {
        unique_id: true,
        reference_id: true,
        amount: true,
        party: true,
        party_id: true,
        transaction: { select: { unique_id: true, unique_code: true, payment_method: true, date: true } },
      },
      orderBy: [{ transaction: { date: "asc" } }, { unique_id: "asc" }],
      take: batchSize,
      ...(cursor && { cursor, skip: 1 }),
    });
    if (expenses.length) await addPaymentRows(reportRows, expenses, uid, recorded);
    if (expenses.length < batchSize) break;
    cursor = { unique_id: expenses[expenses.length - 1].unique_id };
  }

  let lastRequestId = 0;
  while (true) {
    const requests = await ps.purchase_request.findMany({
      where: { status: "approved", unique_id: uid, id: { gt: lastRequestId } },
      select: { ...requestFields, id: true },
      orderBy: { id: "asc" },
      take: batchSize,
    });
    if (requests.length) await addApprovedRequestRows(reportRows, requests, recorded);
    if (requests.length < batchSize) break;
    lastRequestId = requests[requests.length - 1].id;
  }

  await addInvoicedRows(sheet, reportRows, fileOrigin);
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: sheet.rowCount, column: sheet.columnCount } };
  return workbook.xlsx.writeBuffer();
}
