import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";
import PurchaseOrderModel from "../models/PurchaseOrderModel";

// config untuk field yang relasinya TIDAK terhubung di prisma (diisi manual di HelperRelation).
// karena tidak bisa dipakai di `where` prisma, keyword dicari dengan cara:
//   1. query model target pake keyword -> ambil unique_id
//   2. unique_id itu dimasukan ke where table utama sebagai { reference, reference_id: { in: [...] } }
//
// shape:
//   MANUAL_RELATION_SEARCH[table][namaFieldManual] = {
//     referenceField,  // kolom penanda tipe (ex: "reference")
//     targetField,     // kolom yang berisi unique_id target (ex: "reference_id")
//     groups: {        // satu group = satu query ke model target
//       namaGroup: { model, searchFields }
//       atau
//       namaGroup: { refs: [...], model, searchFields }  // satu model dipakai banyak nilai reference
//     }
//   }
export const MANUAL_RELATION_SEARCH = {
  item_request_trail: {
    data_reference: {
      referenceField: "reference",
      targetField: "reference_id",
      // dipakai kalau sort.column ditulis polos ("data_reference"),
      // kalau menyebut kolomnya ("data_reference.id") yang dipakai yang itu
      defaultSortField: "id",
      groups: {
        po: {
          model: PurchaseOrderModel,
          searchFields: [
            "unique_id",
            "unique_code",
            "vendor_name",
            "pic_name",
            "sourcing_document",
            "delivery_description",
            "additional_information",
          ],
        },
        pr: {
          model: PurchaseRequestModel,
          searchFields: ["unique_id", "unique_code", "source_document", "note"],
        },
        inventory: {
          model: InventoriesModel,
          searchFields: ["unique_id", "unique_code", "catalogue_name", "sn", "contact_name", "unit_name"],
        },
        // checkin / checkout / movement_item semuanya nunjuk inventory_movement_item
        // jadi cukup 1 query lalu dipakai buat 3 nilai reference
        movement: {
          refs: ["checkin", "checkout", "movement_item"],
          model: InventoriyMovementItemModel,
          searchFields: [
            "display_name",
            "sn",
            "contact_name",
            "unit_name",
            "inventory_movement.unique_code",
            "inventory_movement.source_document",
          ],
        },
        // belum ada di enum reference_item_request_trail, tapi HelperRelationGetTrails sudah handle
        canvassing_vendor: {
          model: CanvassingVendorModel,
          searchFields: ["unique_id", "sourcing_document", "expected_delivery"],
        },
      },
    },
  },
};

// batas maksimal unique_id per group, biar list `in` tidak membengkak
export const MAX_REFERENCE_IDS = 1000;

// batas maksimal kandidat yang diambil untuk sorting manual.
// kalau lewat batas ini, sorting-nya turun ke perilaku lama (sort per halaman).
export const MAX_SORT_CANDIDATES = 20000;
