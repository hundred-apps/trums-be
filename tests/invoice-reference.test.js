import ps from "../src/models/PrismaModel";
import { ServiceInvoices } from "../src/services/finance_management/Invoices";
import { VendorTrails } from "../src/helper/HelperItemRequestTrail";
import { RelationInquiries } from "../src/helper/HelperInquiries";
import { handleTableSearch } from "../src/libs/HandleSearch";
import { HelperGetFiles } from "../src/helper/HelperFiles";

jest.mock("../src/models/PrismaModel", () => ({
  invoices: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  purchase_order: { findUnique: jest.fn() },
  purchase_order_item: { findFirst: jest.fn() },
  canvassing_item: { findUnique: jest.fn() },
  canvassing: { findFirst: jest.fn() },
  transaction_items: { findMany: jest.fn() },
}));
jest.mock("../src/config/TableConfig", () => ({
  invoices: { model: require("../src/models/PrismaModel").invoices, includes: {}, searchFields: ["unique_code"] },
}));
jest.mock("../src/helper/HelperFiles", () => ({ HelperGetFiles: jest.fn() }));
jest.mock("../src/helper/HelperInventoryMoveItem", () => ({}));
jest.mock("../src/helper/HelperInventoryMovement", () => ({}));
jest.mock("../src/helper/HelperTransactionItem", () => ({}));
jest.mock("../src/helper/HelperPaymentTerms", () => ({}));
jest.mock("../src/helper/HelperChecklist", () => ({}));
jest.mock("../src/helper/HelperPeople", () => ({ FindFilesPeople: jest.fn() }));
jest.mock("../src/helper/HelperPoOrderBank", () => ({ RelationPoOrderbank: jest.fn() }));
jest.mock("../src/helper/HelperRefrenceTransaction", () => ({ HelperGetTransactionRef: jest.fn() }));
jest.mock("../src/helper/HelperPurchaseOrder", () => ({}));
jest.mock("../src/helper/HelperCatalogues", () => ({}));
jest.mock("../src/helper/HelperDocuments", () => ({}));
jest.mock("../src/helper/HelperCanvassing", () => ({}));
jest.mock("../src/helper/HelperPricetag", () => ({}));
jest.mock("../src/helper/HelperItemRequest", () => ({ CountStokItemRequest: jest.fn() }));
jest.mock("../src/libs/ProgressInquiry", () => ({
  getReferenceForInquiry: async () => ({}),
  calculateInquiryProgress: () => ({}),
}));
jest.mock("../src/services/maintenances_management/Maintenances", () => ({}));
jest.mock("../src/services/Catalogues", () => ({}));
jest.mock("../src/services/ItemRequestTrail", () => ({}));
jest.mock("../src/services/finance_management/InvoiceItem", () => ({}));
jest.mock("../src/services/scm/PurchaseOrderBank", () => ({}));

const invoice = (reference) => ({ unique_id: "inv-1", reference, reference_id: "order-1", invoice_item: [] });
const item = (reference_id) => ({ pricetag_item: { reference: "canvassing_item", reference_id } });

beforeEach(() => {
  jest.resetAllMocks();
  HelperGetFiles.mockResolvedValue([]);
  ps.transaction_items.findMany.mockResolvedValue([{ unique_id: "payment-1" }]);
});

describe("invoice search pagination", () => {
  const search = (limit) => handleTableSearch("invoices", null, "INV", null, 0, limit, null, {});

  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    ps.invoices.count.mockResolvedValue(100);
    ps.invoices.findMany.mockImplementation(async ({ take }) =>
      Array.from({ length: take }, (_, i) => ({
        unique_id: "inv-" + (i + 1),
        reference: "sales",
        reference_id: "order-" + (i + 1),
      })),
    );
    ps.purchase_order.findUnique.mockImplementation(async ({ where }) => ({
      unique_id: where.unique_id,
      purchase_order_item: [item(null)],
    }));
  });

  afterEach(() => jest.restoreAllMocks());

  test("a file error on row 11 does not remove references from the 100-row page", async () => {
    HelperGetFiles.mockImplementation(async (table, id) => {
      if (id === "inv-11") throw new Error("file lookup failed");
      return [{ reference_id: id }];
    });
    const small = await search(10);
    const large = await search(100);
    expect(small.data[0].data_reference.unique_id).toBe("order-1");
    expect(large.data.slice(0, 10)).toEqual(small.data);
    expect(large.data).toHaveLength(100);
    expect(large.data.every((row, i) => row.data_reference?.unique_id === "order-" + (i + 1))).toBe(true);
    expect(large.data[10].files).toEqual([]);
    expect(large.data[99].files).toEqual([{ reference_id: "inv-100" }]);
    expect(console.error).toHaveBeenCalledWith("[invoice-search] files", "inv-11", "Error");
    expect(large.total_page).toBe(1);
    expect(small.total_page).toBe(10);
  });

  test("a failed order lookup does not skip later invoices", async () => {
    ps.purchase_order.findUnique.mockImplementation(async ({ where }) => {
      if (where.unique_id === "order-11") throw new Error("order lookup failed");
      return { unique_id: where.unique_id, purchase_order_item: [] };
    });
    const { data } = await search(100);
    expect(data[10].data_reference).toBeNull();
    expect(data[11].data_reference?.unique_id).toBe("order-12");
    expect(data[99].data_reference?.unique_id).toBe("order-100");
    expect(data[99].history_payment).toHaveLength(1);
    expect(console.error).toHaveBeenCalledWith("[invoice-search] reference", "inv-11", "order-11", "Error");
  });

  test("an optional canvassing lookup failure keeps the order already loaded", async () => {
    ps.canvassing.findFirst.mockRejectedValueOnce(new Error("canvassing unavailable"));
    const { data } = await search(100);
    expect(data[0].data_reference).toMatchObject({ unique_id: "order-1", canvassing: null });
    expect(data[99].data_reference.unique_id).toBe("order-100");
  });

  test("missing IDs do not attach unlinked payments or files or break the next row", async () => {
    ps.invoices.findMany.mockResolvedValueOnce([
      { unique_id: null, reference: "sales", reference_id: "order-1" },
      { unique_id: "inv-2", reference: "sales", reference_id: null },
      { unique_id: "inv-3", reference: "purchase_order", reference_id: "order-3" },
    ]);
    const { data } = await search(100);
    expect(data[0]).toMatchObject({ files: [], history_payment: [], data_reference: { unique_id: "order-1" } });
    expect(data[1].data_reference).toBeNull();
    expect(data[2].data_reference.unique_id).toBe("order-3");
    expect(HelperGetFiles).toHaveBeenCalledTimes(2);
    expect(ps.transaction_items.findMany).toHaveBeenCalledTimes(2);
    expect(console.error).not.toHaveBeenCalled();
  });
});

test.each(["purchase_order", "sales"])("invoice detail keeps all %s items when some references are empty", async (type) => {
  ps.invoices.findUnique.mockResolvedValue(invoice(type));
  const items = [item(null), item(""), item("  "), item(undefined), { pricetag_item: null }, item("ref-1")];
  ps.purchase_order.findUnique.mockResolvedValue({ unique_id: "order-1", purchase_order_item: items });
  const ref = { unique_id: "ref-1", canvassing: { unique_id: "c-1", source_document: "so-1" } };
  ps.canvassing_item.findUnique.mockResolvedValue(ref);

  const result = await new ServiceInvoices({ unique_id: "inv-1" }).get();

  expect(ps.canvassing_item.findUnique).toHaveBeenCalledTimes(1);
  expect(ps.canvassing_item.findUnique).toHaveBeenCalledWith({
    where: { unique_id: "ref-1" },
    include: { canvassing: { select: { unique_id: true, source_document: true } } },
  });
  expect(result.data_reference.purchase_order_item.map((row) => row.pricetag_item?.data_reference)).toEqual([
    null, null, null, null, undefined, ref,
  ]);
  expect(result.history_payment).toEqual([{ unique_id: "payment-1" }]);
});

test("an empty or missing canvassing reference does not prevent listing other invoices", async () => {
  ps.invoices.count.mockResolvedValue(2);
  ps.invoices.findMany.mockResolvedValue([invoice("sales"), { unique_id: "inv-2" }]);
  ps.purchase_order.findUnique.mockResolvedValue({
    unique_id: "order-1",
    purchase_order_item: [item(null), item("gone")],
  });
  ps.canvassing_item.findUnique.mockResolvedValue(null);

  const result = await new ServiceInvoices({ page: 1, limit: 10 }).getAll();

  expect(result.query.map((row) => row.unique_id)).toEqual(["inv-1", "inv-2"]);
  expect(result.query[0].data_reference.purchase_order_item[1].pricetag_item.data_reference).toBeNull();
  expect(ps.canvassing_item.findUnique).toHaveBeenCalledTimes(1);
});

test("vendor trails skip the same nullable reference", async () => {
  ps.purchase_order_item.findFirst.mockResolvedValue(item(null));
  const trail = { item_request: { inquiry: { reference: "so", reference_id: "so-1" } } };
  await VendorTrails(trail);
  expect(trail.vendor).toEqual([]);
  expect(ps.canvassing_item.findUnique).not.toHaveBeenCalled();
});

test("an inquiry with no canvassing item ID keeps an empty vendor list", async () => {
  ps.purchase_order_item.findFirst.mockResolvedValue(item(null));
  const inquiry = { reference: "so", reference_id: "so-1", item_request: [{ catalogue_id: "cat-1" }] };
  await RelationInquiries(inquiry);
  expect(inquiry.item_request[0].vendor).toEqual([]);
  expect(ps.canvassing_item.findUnique).not.toHaveBeenCalled();
});
