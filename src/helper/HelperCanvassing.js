import InquiriesModel from "../models/inventory_management/InquiriesModel";
import LogModel from "../models/LogModel";
import PaymentTermsModel from "../models/PaymentTerms";
import PurchaseOrderItemModel from "../models/PurchaseOrderItemModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import { HelperGetFiles } from "./HelperFiles";
import { GetPaymentTerms } from "./HelperPaymentTerms";
import { FindFilesPeople } from "./HelperPeople";
import { HelperGetTransactionRef } from "./HelperRefrenceTransaction";

export const CanvassingRelation = async (existingData) => {
  await GetInquirySource(existingData);

  await GetPaymentTerms(existingData, "rab");
  await GetReferenceCanvassing(existingData);

  if (existingData.canvassing_item && existingData.canvassing_item.length > 0) {
    for (const element of existingData.canvassing_item) {
      const findFiles = await HelperGetFiles("canvassing_item", element.unique_id);
      element.files = findFiles;

      await GetReferenceCanvassing(element);

      if (element.canvassing_vendor && element.canvassing_vendor.length > 0) {
        for (const vendor of element.canvassing_vendor) {
          await GetReferenceCanvassing(vendor);

          const findVendorFiles = await HelperGetFiles("canvassing_vendor", vendor.unique_id);
          vendor.files = findVendorFiles;
        }
      }
    }
  }

  const findFiles = await HelperGetFiles("canvassing", existingData.unique_id);
  existingData.files = findFiles;

  await HelperGetTransactionRef("canvassing", existingData);
};

export const GetInquirySource = async (data) => {
  data.source = null;
  if (data.source_document) {
    const findInquiry = await InquiriesModel.findFirst({
      where: {
        unique_code: data.source_document,
      },
      include: {
        request_to: true,
        request_by: true,
        address: true,
        item_request: true,
      },
    });

    if (findInquiry) data.source = findInquiry;
  }

  return data;
};

export const FindRequestRab = async (existingData) => {
  existingData.request_by = null;

  // request_by: siapa yang mengubah status ke "pending_approval"
  if (
    existingData.status === "pending_approval" ||
    existingData.status === "done"
    // tambahkan status lain di sini kalau ada stage setelah pending_approval
    // yang tetap butuh menampilkan siapa yang request, misal "revised", "rejected", dll
  ) {
    const findRequested = await LogModel.findFirst({
      where: {
        reference: "canvassing",
        reference_id: existingData.unique_id,
        key: "status",
        value: "pending_approval",
      },
      orderBy: {
        created_at: "desc", // ambil log paling baru kalau status pernah di-reset & di-request ulang
      },
      include: {
        people: true,
      },
    });

    if (findRequested && findRequested?.people) {
      const FilesPeople = await FindFilesPeople(findRequested.people);

      existingData.request_by = findRequested.people;
    }
  }
};

export const FindApprovedRab = async (existingData, reference = "canvassing") => {
  existingData.approved_by = null;

  if (existingData.status === "done" || existingData.status === "approve") {
    const findApproved = await LogModel.findFirst({
      where: {
        reference: reference,
        reference_id: existingData.unique_id,
        key: "status",
        value: {
          in: ["done", "approve"],
        },
      },
      include: {
        people: {
          include: {
            departement: true,
          },
        },
      },
    });

    if (findApproved && findApproved?.people) {
      const FilesPeople = await FindFilesPeople(findApproved.people);

      existingData.approved_by = findApproved.people;
    }
  }
};

export const GetReferenceCanvassing = async (existingData) => {
  existingData.reference_data = null;

  if (existingData.reference && existingData.reference_id) {
    if (existingData.reference === "so" || existingData.reference === "po") {
      const findReference = await PurchaseOrder.findUnique({
        where: {
          unique_id: existingData.reference_id,
          type: existingData.reference,
        },
      });

      if (findReference) {
        existingData.reference_data = findReference;
      }
    } else if (existingData.reference === "so_item") {
      const findReference = await PurchaseOrderItemModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      if (findReference) {
        existingData.reference_data = findReference;
      }
    } else if (existingData.reference === "canvassing_vendor") {
      const findReference = await CanvassingVendorModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      if (findReference) {
        existingData.reference_data = findReference;
      }
    } else if (existingData.reference === "purchase_order_item") {
      const findReference = await PurchaseOrderItemModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      if (findReference) {
        existingData.reference_data = findReference;
      }
    }
  }
};
