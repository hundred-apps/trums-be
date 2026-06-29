import TableConfig from "../config/TableConfig";
import ContactModel from "../models/ContactModel";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import PriceTagModel from "../models/PricetagModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import { ServiceRefrenceTransaction } from "../services/RefrenceTransaction";

const config = TableConfig["reference_transaction_adjustment"];

export const HelperRefrenceTransaction = async (tx, reference_transaction, data, reference) => {
  var result = [];

  if (!reference) throw new Error("reference helper error : reference is required");

  if (reference_transaction && reference_transaction.length > 0) {
    for (const element of reference_transaction) {
      if (element) {
        element.reference = reference;
        element.reference_id = data.unique_id;
        element.created_by = data.created_by;

        const UpsertRefTrx = await new ServiceRefrenceTransaction(element).upsert(tx);

        result.push(UpsertRefTrx.message);
      }
    }
  }

  return result;
};

// export const HelperGetTransactionRef = async (reference, existingData) => {
//   const trails = await ReferenceTransactionAdjustmentModel.findMany({
//     where: { reference, reference_id: existingData.unique_id },
//     orderBy: { version: "desc" },
//     include: config.includes,
//   });

//   for (const item of trails) {
//     await GetRefTransaction(item);
//   }

//   existingData.reference_transaction = trails ?? null;

//   if (existingData.canvassing_item && existingData.canvassing_item.length > 0) {
//     for (const e of existingData.canvassing_item) {
//       if (e.canvassing_vendor && e.canvassing_vendor.length > 0) {
//         for (const v of e.canvassing_vendor) {
//           const trails = await ReferenceTransactionAdjustmentModel.findMany({
//             where: { reference: "canvassing_vendor", reference_id: v?.unique_id },
//             orderBy: { version: "desc" },
//             include: config.includes,
//           });

//           for (const item of trails) {
//             await GetRefTransaction(item);
//           }

//           v.reference_transaction = trails ?? [];
//         }
//       }
//     }
//   } else if (existingData.canvassing_vendor && existingData.canvassing_vendor.length > 0) {
//     for (const v of existingData.canvassing_vendor) {
//       const trails = await ReferenceTransactionAdjustmentModel.findMany({
//         where: { reference: "canvassing_vendor", reference_id: v?.unique_id },
//         orderBy: { version: "desc" },
//         include: config.includes,
//       });

//       for (const item of trails) {
//         await GetRefTransaction(item);
//       }

//       v.reference_transaction = trails ?? [];
//     }
//   }

//   return trails;
// };

export const HelperGetTransactionRef = async (reference, existingData) => {
  // --- 1. Kumpulkan semua vendor unique_id ---
  const vendorIds = [];

  const canvassingVendors =
    existingData.canvassing_item?.length > 0
      ? existingData.canvassing_item.flatMap((e) => e.canvassing_vendor ?? [])
      : (existingData.canvassing_vendor ?? []);

  for (const v of canvassingVendors) {
    if (v?.unique_id) vendorIds.push(v.unique_id);
  }

  // --- 2. Parallel: fetch main trails + semua vendor trails sekaligus ---
  const [mainTrails, vendorTrails] = await Promise.all([
    ReferenceTransactionAdjustmentModel.findMany({
      where: { reference, reference_id: existingData.unique_id },
      orderBy: { version: "desc" },
      include: config.includes,
    }),
    vendorIds.length > 0
      ? ReferenceTransactionAdjustmentModel.findMany({
          where: {
            reference: "canvassing_vendor",
            reference_id: { in: vendorIds },
          },
          orderBy: { version: "desc" },
          include: config.includes,
        })
      : Promise.resolve([]),
  ]);

  // --- 3. Parallel: GetRefTransaction untuk semua item sekaligus ---
  await Promise.all([
    ...mainTrails.map((item) => GetRefTransaction(item)),
    ...vendorTrails.map((item) => GetRefTransaction(item)),
  ]);

  // --- 4. Group vendor trails by reference_id ---
  const vendorTrailsMap = vendorTrails.reduce((acc, trail) => {
    if (!acc[trail.reference_id]) acc[trail.reference_id] = [];
    acc[trail.reference_id].push(trail);
    return acc;
  }, {});

  // --- 5. Assign ke masing-masing vendor ---
  for (const v of canvassingVendors) {
    v.reference_transaction = vendorTrailsMap[v?.unique_id] ?? [];
  }

  existingData.reference_transaction = mainTrails ?? null;

  return mainTrails;
};

export const GetRefTransaction = async (existingData) => {
  existingData.data_reference = null;
  existingData.party = null;

  existingData.amount = parseFloat(existingData.amount);

  if (existingData?.reference_id) {
    switch (existingData.reference) {
      case "po":
        const findPO = await PurchaseOrder.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findPO ?? null;
        break;
      case "canvassing":
        const findCanvassing = await CanvassingModel.findUnique({ where: { unique_id: existingData.reference_id } });
        existingData.data_reference = findCanvassing ?? null;
        break;
      case "canvassing_item":
        const findCanvassingItem = await CanvassingItemModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findCanvassingItem ?? null;
        break;
      case "canvassing_vendor":
        const findCanvassingVendor = await CanvassingVendorModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findCanvassingVendor ?? null;
        break;
      case "invoice":
        const findInvoice = await InvoicesModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findInvoice ?? null;
        break;
      case "pricetag":
        const findPricetag = await PriceTagModel.findUnique({
          where: { unique_id: existingData.reference_id },
        });
        existingData.data_reference = findPricetag ?? null;
        break;

      default:
        break;
    }
  }

  if (existingData?.party_type && existingData?.party_id) {
    switch (existingData.party_type) {
      case "contact":
        const findContact = await ContactModel.findUnique({ where: { unique_id: existingData.party_id } });
        existingData.party = findContact ?? null;
        break;

      default:
        break;
    }
  }
};
