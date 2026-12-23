import Elastic from "../src/config/ElasticSearch";
import CanvassingModel from "../src/models/scm/CanvassingModel";
import CanvassingItemModel from "../src/models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../src/models/scm/CanvassingVendorModel";
import InquiriesModel from "../src/models/inventory_management/InquiriesModel";
import { HelperDelete } from "../src/helper/HelperDelete";
import { SearchWithElastic } from "../src/libs/ElasticSearch.service";
import { syncAllCanvassingToElastic, syncToElastic } from "../src/helper/SycnElasticSearch";

jest.mock("../src/config/ElasticSearch", () => {
  const ELASTIC_INDEX_MAP = {
    canvassing: "trums_canvassing",
    canvassing_item: "trums_canvassing_item",
    canvassing_vendor: "trums_canvassing_vendor",
  };

  return {
    __esModule: true,
    ELASTIC_INDEX_MAP,
    resolveElasticIndex: (table) => ELASTIC_INDEX_MAP[table] || table,
    default: {
      update: jest.fn(),
      delete: jest.fn(),
      bulk: jest.fn(),
      search: jest.fn(),
      ping: jest.fn(),
    },
  };
});

jest.mock("../src/models/scm/CanvassingModel", () => ({
  __esModule: true,
  default: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
}));

jest.mock("../src/models/scm/CanvassingItemModel", () => ({
  __esModule: true,
  default: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
}));

jest.mock("../src/models/scm/CanvassingVendorModel", () => ({
  __esModule: true,
  default: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
}));

jest.mock("../src/models/inventory_management/InquiriesModel", () => ({
  __esModule: true,
  default: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
  },
}));

jest.mock("../src/helper/HelperFiles", () => ({
  HelperDeleteFiles: jest.fn(async () => true),
}));

jest.mock("../src/services/Log", () => ({
  HandleLog: jest.fn().mockImplementation(() => ({
    create: jest.fn(async () => ({ success: true })),
  })),
}));

function makeSampleSource() {
  return {
    unique_id: "inq-uid-1",
    unique_code: "INQ/TMP/2026/12/0001",
    date: 1796800000,
    type: "sales_inquiry",
    priority: "low",
    status: "canvassing",
    request_to: {
      unique_id: "cust-uid-1",
      unique_code: "CNT-CUST1",
      name: "PT Customer Sejahtera",
      email: "buyer@customer.test",
      phone: "081234567890",
      website: "https://customer.test",
    },
    request_by: {
      unique_id: "pic-uid-1",
      unique_code: "CNT-PIC1",
      name: "Budi PIC",
      email: null,
      phone: "081111111111",
      website: null,
    },
    address: {
      unique_id: "addr-uid-1",
      address_name: "Gudang Customer",
      street: "Jl. Industri No. 10",
      village: "PLUIT",
      city: "PENJARINGAN",
      regency: "KOTA JAKARTA UTARA",
      province: "DKI JAKARTA",
      country: "indonesia",
    },
  };
}

function makeSampleVendor() {
  return {
    id: 301,
    unique_id: "cv-uid-1",
    canvassing_item_id: "ci-uid-1",
    canvassing_item_version: 2,
    pricetag_item_id: "pt-item-1",
    pricetag_item_version: 1,
    vendor_id: "vendor-uid-1",
    vendor_version: 1,
    catalogue_id: "cat-uid-1",
    catalogue_version: 1,
    equivalent_id: null,
    type_item: "original",
    quantity: 10,
    unit_id: "unit-uid-1",
    unit_name: "piece",
    unit_version: 1,
    unit_price: 50000,
    total_price: 500000,
    selling_price: 75000,
    total_selling_price: 750000,
    status: "selected",
    created_at: 1796801000,
    created_by: "user-1",
    updated_at: 1796802000,
    version: 2,
    is_deleted: false,
    vendor: {
      unique_id: "vendor-uid-1",
      unique_code: "CNT-VEND1",
      name: "Toko Maju Jaya",
      email: "sales@majujaya.test",
      phone: "085700001111",
      website: "https://majujaya.test",
      is_company: true,
      tags: "sparepart",
    },
    catalogue: {
      unique_id: "cat-uid-1",
      unique_code: "CAT-001",
      name: "Filter Oli Komatsu",
      type: "item",
      brand: { name: "Komatsu" },
    },
  };
}

function makeSampleItem() {
  return {
    id: 201,
    unique_id: "ci-uid-1",
    catalogue_id: "cat-uid-1",
    catalogue_name: "Filter Oli Komatsu",
    catalogue_version: 1,
    unit_id: "unit-uid-1",
    unit_name: "piece",
    unit_version: 1,
    quantity: 10,
    type_item: "request",
    unit_selling_price: 75000,
    total_selling_price: 750000,
    canvassing_vendor: [makeSampleVendor()],
  };
}

function makeSampleCanvassing() {
  return {
    id: 101,
    unique_id: "cvs-uid-1",
    unique_code: "CVS/TMP/2026/12/0001",
    source_document: "INQ/TMP/2026/12/0001",
    description: "Pengadaan filter",
    status: "canvassing",
    status_cek: "pending",
    checked_at: null,
    checked_by: null,
    expired_price: 1797500000,
    address: null,
    created_at: 1796800500,
    created_by: "user-1",
    updated_at: 1796802500,
    version: 3,
    source: makeSampleSource(),
    people: { name: "Admin", phone: "081200009999" },
    canvassing_item: [makeSampleItem()],
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  Elastic.update.mockResolvedValue({ result: "updated" });
  Elastic.delete.mockResolvedValue({ result: "deleted" });
  Elastic.bulk.mockResolvedValue({ errors: false, items: [] });
  Elastic.search.mockResolvedValue({ hits: { total: { value: 0 }, hits: [] } });
});

test("syncToElastic cascades canvassing -> canvassing_item -> canvassing_vendor with item, price, vendor, and source", async () => {
  const canvassing = makeSampleCanvassing();

  const ok = await syncToElastic("canvassing", "add", canvassing, {
    relatedItems: [{ field: "canvassing_item", relatedItems: ["canvassing_vendor"] }],
  });

  expect(ok).toBe(true);
  expect(Elastic.update).toHaveBeenCalledTimes(3);

  const byIndex = Object.fromEntries(Elastic.update.mock.calls.map(([args]) => [args.index, args]));

  expect(byIndex.trums_canvassing.id).toBe("101");
  expect(byIndex.trums_canvassing.doc.expired_price).toBe(1797500000);
  expect(byIndex.trums_canvassing.doc.source.request_to.name).toBe("PT Customer Sejahtera");

  expect(byIndex.trums_canvassing_item.id).toBe("201");
  expect(byIndex.trums_canvassing_item.doc.canvassing.source.request_to.name).toBe("PT Customer Sejahtera");
  expect(byIndex.trums_canvassing_item.doc.canvassing_vendor[0].catalogue).toEqual({
    unique_id: "cat-uid-1",
    unique_code: "CAT-001",
    name: "Filter Oli Komatsu",
    type: "item",
    brand: { name: "Komatsu" },
  });
  expect(byIndex.trums_canvassing_item.doc.canvassing_vendor[0].vendor.name).toBe("Toko Maju Jaya");
  expect(byIndex.trums_canvassing_item.doc.canvassing_vendor[0].vendor.unique_code).toBe("CNT-VEND1");

  expect(byIndex.trums_canvassing_vendor.id).toBe("301");
  expect(byIndex.trums_canvassing_vendor.doc).toMatchObject({
    unit_price: 50000,
    total_price: 500000,
    selling_price: 75000,
    total_selling_price: 750000,
    vendor: {
      unique_id: "vendor-uid-1",
      unique_code: "CNT-VEND1",
      name: "Toko Maju Jaya",
      phone: "085700001111",
      is_company: true,
    },
    catalogue: {
      name: "Filter Oli Komatsu",
      brand: { name: "Komatsu" },
    },
  });
  expect(byIndex.trums_canvassing_vendor.doc.canvassing_item.canvassing.source.request_to.name).toBe(
    "PT Customer Sejahtera",
  );
});

test("standalone syncToElastic for canvassing_item and canvassing_vendor reads nested canvassing and source without context", async () => {
  const canvassing = makeSampleCanvassing();
  const item = { ...makeSampleItem(), canvassing: { ...canvassing, canvassing_item: undefined } };
  const vendor = { ...makeSampleVendor(), canvassing_item: item };

  expect(await syncToElastic("canvassing_item", "update", item)).toBe(true);
  expect(await syncToElastic("canvassing_vendor", "update", vendor)).toBe(true);

  const itemCall = Elastic.update.mock.calls.find(([arg]) => arg.index === "trums_canvassing_item")[0];
  const vendorCall = Elastic.update.mock.calls.find(([arg]) => arg.index === "trums_canvassing_vendor")[0];

  expect(itemCall.doc.canvassing.unique_code).toBe("CVS/TMP/2026/12/0001");
  expect(itemCall.doc.canvassing.source.unique_code).toBe("INQ/TMP/2026/12/0001");
  expect(vendorCall.doc.canvassing_item.canvassing.unique_code).toBe("CVS/TMP/2026/12/0001");
  expect(vendorCall.doc.canvassing_item.canvassing.source.request_by.name).toBe("Budi PIC");
});

test("HelperDelete cascades ES deletes for canvassing, canvassing_item, and canvassing_vendor", async () => {
  const canvassingRecord = {
    id: 101,
    unique_id: "cvs-uid-1",
    canvassing_item: [
      {
        id: 201,
        unique_id: "ci-uid-1",
        canvassing_vendor: [{ id: 301, unique_id: "cv-uid-1" }],
      },
    ],
  };

  const makeTx = (table, record) => ({
    [table]: {
      findUnique: jest.fn(async () => record),
      delete: jest.fn(async () => record),
    },
    logs: { create: jest.fn(async () => ({})) },
  });

  await HelperDelete(makeTx("canvassing", canvassingRecord), "canvassing", { unique_id: "cvs-uid-1", created_by: "u1" }, [
    "canvassing_item",
  ]);
  await new Promise((resolve) => setImmediate(resolve));

  const txCanvassingDeleteArg = Elastic.delete.mock.calls.map(([c]) => `${c.index}:${c.id}`);
  expect(txCanvassingDeleteArg).toEqual([
    "trums_canvassing:101",
    "trums_canvassing_item:201",
    "trums_canvassing_vendor:301",
  ]);

  Elastic.delete.mockClear();
  const itemRecord = canvassingRecord.canvassing_item[0];
  await HelperDelete(makeTx("canvassing_item", itemRecord), "canvassing_item", { unique_id: "ci-uid-1", created_by: "u1" }, [
    "canvassing_vendor",
  ]);
  await new Promise((resolve) => setImmediate(resolve));
  expect(Elastic.delete.mock.calls.map(([c]) => `${c.index}:${c.id}`)).toEqual([
    "trums_canvassing_item:201",
    "trums_canvassing_vendor:301",
  ]);

  Elastic.delete.mockClear();
  const vendorRecord = { id: 301, unique_id: "cv-uid-1", canvassing_item_id: "ci-uid-1" };
  await HelperDelete(makeTx("canvassing_vendor", vendorRecord), "canvassing_vendor", { unique_id: "cv-uid-1", created_by: "u1" }, []);
  await new Promise((resolve) => setImmediate(resolve));
  expect(Elastic.delete.mock.calls.map(([c]) => `${c.index}:${c.id}`)).toEqual(["trums_canvassing_vendor:301"]);
});

test("syncAllCanvassingToElastic batches all 3 models with doc_as_upsert and returns counts", async () => {
  const source = makeSampleSource();
  const canvassingRow = { ...makeSampleCanvassing(), source: undefined };
  const itemRow = { ...makeSampleItem(), canvassing: { ...canvassingRow, canvassing_item: undefined } };
  const vendorRow = { ...makeSampleVendor(), canvassing_item: itemRow };

  InquiriesModel.findMany.mockResolvedValue([source]);
  CanvassingModel.findMany.mockResolvedValueOnce([canvassingRow]);
  CanvassingItemModel.findMany.mockResolvedValueOnce([itemRow]);
  CanvassingVendorModel.findMany.mockResolvedValueOnce([vendorRow]);

  const result = await syncAllCanvassingToElastic({ batchSize: 100 });

  expect(result).toEqual({
    success: true,
    indices: {
      canvassing: "trums_canvassing",
      canvassing_item: "trums_canvassing_item",
      canvassing_vendor: "trums_canvassing_vendor",
    },
    counts: {
      canvassing: 1,
      canvassing_item: 1,
      canvassing_vendor: 1,
    },
    errors: [],
  });
  expect(Elastic.bulk).toHaveBeenCalledTimes(3);

  const calls = Elastic.bulk.mock.calls.map(([arg]) => arg.operations);
  expect(calls[0][0]).toEqual({ update: { _index: "trums_canvassing", _id: "101" } });
  expect(calls[0][1].doc_as_upsert).toBe(true);
  expect(calls[0][1].doc.source.request_to.name).toBe("PT Customer Sejahtera");

  expect(calls[1][0]).toEqual({ update: { _index: "trums_canvassing_item", _id: "201" } });
  expect(calls[1][1].doc_as_upsert).toBe(true);
  expect(calls[1][1].doc.canvassing.source.unique_code).toBe("INQ/TMP/2026/12/0001");

  expect(calls[2][0]).toEqual({ update: { _index: "trums_canvassing_vendor", _id: "301" } });
  expect(calls[2][1].doc_as_upsert).toBe(true);
  expect(calls[2][1].doc.unit_price).toBe(50000);
  expect(calls[2][1].doc.vendor.name).toBe("Toko Maju Jaya");
  expect(calls[2][1].doc.catalogue.name).toBe("Filter Oli Komatsu");
});

test("inquiries update propagates source to trums_canvassing", async () => {
  CanvassingModel.findMany.mockResolvedValueOnce([{ id: 101 }]);

  const ok = await syncToElastic("inquiries", "update", {
    id: 50,
    ...makeSampleSource(),
  });

  expect(ok).toBe(true);
  expect(Elastic.update).toHaveBeenCalledWith(
    expect.objectContaining({
      index: "trums_canvassing",
      id: "101",
      doc: expect.objectContaining({
        source: expect.objectContaining({
          unique_code: "INQ/TMP/2026/12/0001",
        }),
      }),
    }),
  );
  expect(Elastic.update).toHaveBeenCalledWith(
    expect.objectContaining({
      index: "inquiries",
      id: "50",
    }),
  );
});

test("SearchWithElastic resolves trums_* for canvassing tables and leaves other tables unprefixed", async () => {
  Elastic.search.mockResolvedValueOnce({
    hits: {
      total: { value: 1 },
      hits: [
        {
          _id: "301",
          _score: 5.5,
          _source: {
            unique_id: "cv-uid-1",
            unit_price: 50000,
            catalogue: { name: "Filter Oli Komatsu" },
            vendor: { name: "Toko Maju Jaya" },
          },
        },
      ],
    },
  });

  const vendorRes = await SearchWithElastic({ table: "canvassing_vendor", q: "Filter Oli" });
  expect(Elastic.search).toHaveBeenCalledWith(expect.objectContaining({ index: "trums_canvassing_vendor" }));
  expect(vendorRes.total).toBe(1);

  Elastic.search.mockResolvedValueOnce({
    hits: {
      total: { value: 1 },
      hits: [{ _id: "10", _score: 2.1, _source: { unique_id: "cnt-1", name: "Toko Maju Jaya" } }],
    },
  });

  await SearchWithElastic({ table: "contacts", q: "Maju" });
  expect(Elastic.search).toHaveBeenLastCalledWith(expect.objectContaining({ index: "contacts" }));
});
