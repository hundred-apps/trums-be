import ExcelJS from "exceljs";
import ps from "../../models/PrismaModel";

const wibOffsetMs = 7 * 60 * 60 * 1000;
const active = { OR: [{ is_deleted: false }, { is_deleted: null }] };
const contactFields = { name: true, phone: true, email: true };
const vendor = { select: { ...contactFields, parent: { select: contactFields } } };
const orderFields = {
  unique_id: true,
  unique_code: true,
  vendor_id: true,
  vendor_name: true,
  vendor,
  pic: { select: contactFields },
};
const trailFields = { reference: true, reference_id: true, is_deleted: true };

function getRequestId(item, orderId) {
  const prTrail = item?.pr_item_request_trail;
  const trail = prTrail || item?.item_request_trail;
  if (!trail || trail.is_deleted) return null;
  if (trail.reference === "pr") return trail.reference_id;

  // Data lama bisa mencatat trail PO tanpa menyimpan relasi langsung ke trail PR.
  const candidates = trail.item_request?.item_request_trail;
  if (!prTrail && trail.reference === "po" && trail.reference_id === orderId && candidates?.length === 1) {
    return candidates[0].reference_id;
  }
  return null;
}

function formatAddress(address) {
  return [address?.street, address?.village, address?.city, address?.regency, address?.province, address?.codepos]
    .filter(Boolean)
    .join(", ");
}

async function addPaymentRows(sheet, payments, uid) {
  const bills = await ps.bills.findMany({
    where: { unique_id: { in: [...new Set(payments.map((payment) => payment.reference_id))] } },
    select: {
      unique_id: true,
      unique_code: true,
      vendor_id: true,
      vendor_name: true,
      payment_method: true,
      address: {
        select: {
          street: true,
          village: true,
          city: true,
          regency: true,
          province: true,
          codepos: true,
          phone: true,
        },
      },
      purchase_order: { select: orderFields },
      bill_item: {
        where: active,
        orderBy: { id: "asc" },
        include: {
          purchase_order_item: {
            select: {
              order_id: true,
              vendor_id: true,
              vendor_name: true,
              catalogue_name: true,
              unit_name: true,
              vendor,
              catalogue: { select: { unique_code: true, name: true } },
              unit: { select: { name: true } },
              purchase_order: { select: orderFields },
              pr_item_request_trail: { select: trailFields },
              item_request_trail: {
                select: {
                  ...trailFields,
                  item_request: {
                    select: {
                      item_request_trail: {
                        where: { ...active, reference: "pr" },
                        select: { reference_id: true },
                        take: 2,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!bills.length) return;

  const billsById = new Map(bills.map((bill) => [bill.unique_id, bill]));
  const linesByBillId = new Map();
  const requestIds = new Set();
  for (const bill of bills) {
    const items = bill.bill_item.length ? bill.bill_item : [null];
    const lines = items.map((billItem) => {
      const item = billItem?.purchase_order_item;
      const order = item?.purchase_order || bill.purchase_order;
      const requestId = getRequestId(item, item?.order_id || order?.unique_id);
      if (requestId) requestIds.add(requestId);
      return { billItem, item, order, requestId };
    });
    linesByBillId.set(bill.unique_id, lines);
  }

  const vendorIds = [...new Set(bills.map((bill) => bill.vendor_id).filter(Boolean))];
  const [requests, contacts] = await Promise.all([
    ps.purchase_request.findMany({
      where: { unique_id: { in: [...requestIds] } },
      select: { unique_id: true, unique_code: true, requester: { select: { name: true } } },
    }),
    ps.contacts.findMany({
      where: { unique_id: { in: vendorIds } },
      select: { unique_id: true, ...vendor.select },
    }),
  ]);
  const requestsById = new Map(requests.map((request) => [request.unique_id, request]));
  const contactsById = new Map(contacts.map((contact) => [contact.unique_id, contact]));

  for (const payment of payments) {
    const bill = billsById.get(payment.reference_id);
    if (!bill) continue;

    const lines = linesByBillId.get(bill.unique_id).filter((line) => !uid || line.requestId === uid);
    for (const [index, { billItem, item, order, requestId }] of lines.entries()) {
      const request = requestsById.get(requestId);
      const vendorId = bill.vendor_id || item?.vendor_id || order?.vendor_id;
      const contact =
        contactsById.get(vendorId) ||
        (item?.vendor_id === vendorId ? item?.vendor : null) ||
        (order?.vendor_id === vendorId ? order?.vendor : null);
      const vendorName =
        contact?.parent?.name ||
        bill.vendor_name ||
        contact?.name ||
        (item?.vendor_id === vendorId ? item?.vendor_name : null) ||
        (order?.vendor_id === vendorId ? order?.vendor_name : null);
      const pic = order?.vendor_id === vendorId ? order?.pic || contact : contact;

      sheet.addRow({
        date: new Date(payment.payment_date * 1000 + wibOffsetMs),
        payment: payment.unique_code || payment.unique_id || String(payment.id),
        method: payment.payment_method || bill.payment_method,
        paid: index === 0 ? payment.amount : null,
        requester: request?.requester?.name,
        vendor: vendorName,
        address: formatAddress(bill.address),
        contact: [
          pic?.name,
          pic?.phone || contact?.phone || bill.address?.phone || contact?.parent?.phone,
          pic?.email || contact?.email || contact?.parent?.email,
        ].filter(Boolean).join(" / "),
        pr: request?.unique_code || request?.unique_id,
        po: order?.unique_code || order?.unique_id,
        bill: bill.unique_code || bill.unique_id,
        catalogue: item?.catalogue?.unique_code,
        item: billItem?.item_name || item?.catalogue_name || item?.catalogue?.name,
        unit: item?.unit_name || item?.unit?.name,
        quantity: billItem?.quantity,
        unitPrice: billItem?.unit_price,
        itemAmount: billItem?.amount,
      });
    }
  }
}

export async function getPurchaseRequestExport(uid) {
  if (uid && !(await ps.purchase_request.findUnique({ where: { unique_id: uid }, select: { unique_id: true } }))) {
    return null;
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Realisasi Pembelian", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "Tanggal Bayar (WIB)", key: "date", width: 22, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Nomor Pembayaran", key: "payment", width: 26 },
    { header: "Metode Bayar", key: "method", width: 16 },
    { header: "Nominal Dibayar per Tagihan", key: "paid", width: 30, style: { numFmt: "#,##0.00" } },
    { header: "Pemohon", key: "requester", width: 27 },
    { header: "Vendor / Tempat Beli", key: "vendor", width: 34 },
    { header: "Alamat Vendor", key: "address", width: 48 },
    { header: "Kontak Vendor", key: "contact", width: 38 },
    { header: "Nomor PR", key: "pr", width: 24 },
    { header: "Nomor PO", key: "po", width: 24 },
    { header: "Nomor Tagihan", key: "bill", width: 24 },
    { header: "Kode Barang", key: "catalogue", width: 20 },
    { header: "Nama Barang", key: "item", width: 44 },
    { header: "Satuan", key: "unit", width: 14 },
    { header: "Qty Ditagih", key: "quantity", width: 14 },
    { header: "Harga Satuan", key: "unitPrice", width: 19, style: { numFmt: "#,##0.00" } },
    { header: "Nilai Item Tagihan", key: "itemAmount", width: 20, style: { numFmt: "#,##0.00" } },
  ];
  sheet.getRow(1).font = { bold: true };

  const now = Date.now();
  const year = new Date(now + wibOffsetMs).getUTCFullYear();
  const from = (Date.UTC(year, 0, 1) - wibOffsetMs) / 1000;
  const until = Math.floor(now / 1000);
  const batchSize = 250;
  let cursor;
  while (true) {
    const payments = await ps.payment.findMany({
      where: {
        reference: "bill",
        reference_id: { not: null },
        amount: { gt: 0 },
        payment_date: { gte: from, lte: until },
      },
      select: {
        id: true,
        unique_id: true,
        unique_code: true,
        reference_id: true,
        payment_method: true,
        payment_date: true,
        amount: true,
      },
      orderBy: [{ payment_date: "asc" }, { id: "asc" }],
      take: batchSize,
      ...(cursor && { cursor, skip: 1 }),
    });
    if (payments.length) await addPaymentRows(sheet, payments, uid);
    if (payments.length < batchSize) break;
    cursor = { id: payments[payments.length - 1].id };
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: sheet.rowCount, column: sheet.columnCount } };
  return workbook.xlsx.writeBuffer();
}
