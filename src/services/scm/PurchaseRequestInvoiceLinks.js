import ps from "../../models/PrismaModel";

export const inquiryFields = { unique_id: true, unique_code: true, reference: true, reference_id: true };

export async function addInvoicedRows(sheet, sources, fileOrigin) {
  const sourceDocuments = [
    ...new Set(sources.filter(({ inquiry }) => !inquiry).map(({ sourceDocument }) => sourceDocument).filter(Boolean)),
  ];
  const inquiries = sourceDocuments.length
    ? await ps.inquiries.findMany({
        where: { OR: [{ unique_id: { in: sourceDocuments } }, { unique_code: { in: sourceDocuments } }] },
        select: inquiryFields,
      })
    : [];
  const inquiriesById = new Map(inquiries.map((inquiry) => [inquiry.unique_id, inquiry]));
  const inquiriesByNumber = new Map();
  for (const inquiry of inquiries) {
    const number = inquiry.unique_code;
    if (!number) continue;
    // Nomor inquiry tidak unik di schema. Hindari memilih salah satu jika ambigu.
    inquiriesByNumber.set(number, inquiriesByNumber.has(number) ? null : inquiry);
  }

  const rows = sources.map(({ values, payment, billItemId, inquiry, sourceDocument }) => ({
    values,
    payment,
    billItemId,
    inquiry: inquiry || inquiriesById.get(sourceDocument) || inquiriesByNumber.get(sourceDocument),
  }));
  const salesIds = [
    ...new Set(rows.filter(({ inquiry }) => inquiry?.reference === "so")
      .map(({ inquiry }) => inquiry.reference_id).filter(Boolean)),
  ];
  const sales = salesIds.length
    ? await ps.purchase_order.findMany({
        where: { unique_id: { in: salesIds }, OR: [{ type: "so" }, { type: null }] },
        select: { unique_id: true, unique_code: true },
      })
    : [];
  const salesById = new Map(sales.map((order) => [order.unique_id, order]));

  const invoices = sales.length
    ? await ps.invoices.findMany({
        where: {
          reference_id: { in: [...salesById.keys()] },
          OR: [{ reference: "sales" }, { reference: "purchase_order", type: "out" }],
        },
        select: {
          unique_id: true,
          unique_code: true,
          reference_id: true,
          files: { select: { filename: true, filename_original: true, image_path: true } },
        },
        orderBy: [{ invoice_date: "desc" }, { id: "desc" }],
      })
    : [];
  const invoiceIds = invoices.map(({ unique_id }) => unique_id).filter(Boolean);
  const files = invoiceIds.length
    ? await ps.files.findMany({
        where: {
          reference: "invoices",
          reference_id: { in: invoiceIds },
          filename: { not: null },
          OR: [{ is_deleted: false }, { is_deleted: null }],
        },
        select: { reference_id: true, filename: true, filename_original: true, image_path: true },
        orderBy: [{ created_at: "asc" }, { unique_id: "asc" }],
      })
    : [];
  const filesByInvoice = new Map();
  for (const file of files) {
    if (!filesByInvoice.has(file.reference_id)) filesByInvoice.set(file.reference_id, []);
    filesByInvoice.get(file.reference_id).push(file);
  }

  const invoicesBySale = new Map();
  for (const invoice of invoices) {
    if (!invoicesBySale.has(invoice.reference_id)) invoicesBySale.set(invoice.reference_id, []);
    invoicesBySale.get(invoice.reference_id).push(invoice);
  }

  const firstAttachment = sheet.getColumn("invoiceAttachment").number;
  const displayedPayments = new Set();
  const displayedBillItems = new Set();
  for (const { values, payment, billItemId, inquiry } of rows) {
    const order = inquiry?.reference === "so" ? salesById.get(inquiry.reference_id) : null;
    if (!order) continue;

    const relatedInvoices = invoicesBySale.get(order.unique_id) || [];
    const invoiceNumbers = [...new Set(relatedInvoices.map((invoice) => invoice.unique_code).filter(Boolean))];
    if (!invoiceNumbers.length) continue;

    const paid = payment && !displayedPayments.has(payment) ? payment.amount : null;
    if (payment) displayedPayments.add(payment);
    const isRepeatedBillItem = billItemId != null && displayedBillItems.has(billItemId);
    if (billItemId != null) displayedBillItems.add(billItemId);
    const row = sheet.addRow({
      ...values,
      quantity: isRepeatedBillItem ? null : values.quantity,
      itemAmount: isRepeatedBillItem ? null : values.itemAmount,
      invoice: invoiceNumbers.join("\n"),
      so: order.unique_code || order.unique_id,
      inquiry: inquiry.unique_code || inquiry.unique_id,
      paid,
    });
    row.getCell("invoice").alignment = { wrapText: true, vertical: "top" };
    if (invoiceNumbers.length > 1) row.height = Math.min(15 * invoiceNumbers.length, 405);

    let attachmentColumn = firstAttachment;
    for (const invoice of relatedInvoices) {
      const files = [...(filesByInvoice.get(invoice.unique_id) || []), ...invoice.files];
      const seen = new Set();
      for (const file of files) {
        if (!file.filename || /[\\/]/.test(file.filename) || [".", ".."].includes(file.filename)) continue;
        if (seen.has(file.filename)) continue;
        if (file.image_path && !["/files", "/files/"].includes(file.image_path)) continue;
        seen.add(file.filename);

        const filePath = `/files/${encodeURIComponent(file.filename)}`;
        const hyperlink = fileOrigin ? new URL(filePath, fileOrigin).href : filePath;
        const label = file.filename_original || file.filename;
        const column = sheet.getColumn(attachmentColumn);
        if (!column.header) {
          column.header = `Lampiran Invoice ${attachmentColumn - firstAttachment + 1}`;
          column.width = 42;
          sheet.getRow(1).getCell(attachmentColumn).font = { bold: true };
        }
        const cell = row.getCell(attachmentColumn);
        cell.value = { text: invoice.unique_code ? `${invoice.unique_code} · ${label}` : label, hyperlink };
        cell.font = { color: { argb: "FF0563C1" }, underline: true };
        attachmentColumn += 1;
      }
    }
  }
}
