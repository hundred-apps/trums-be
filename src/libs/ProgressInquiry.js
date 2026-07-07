import PriceTagModel from "../models/PricetagModel";
import CanvassingModel from "../models/scm/CanvassingModel";

// Hitung progress 1 inquiry — progress selalu dari canvassing, ref_code/ref_id bisa dari pricetag kalau quotation
export const calculateInquiryProgress = (inq, canvassing, pricetag) => {
  const itemRequests = inq?.item_request || [];
  const totalItem = itemRequests.length;
  let completedItem = 0;

  if (canvassing && totalItem > 0) {
    const completedCatalogueIds = new Set(
      canvassing.canvassing_item
        .filter((ci) => ci.canvassing_vendor && ci.canvassing_vendor.length > 0)
        .map((ci) => ci.catalogue_id),
    );

    for (const item of itemRequests) {
      if (completedCatalogueIds.has(item.catalogue_id)) {
        completedItem++;
      }
    }
  }

  const isQuotation = inq?.status === "quotation";
  // Kalau quotation & pricetag ketemu, pakai ref dari pricetag. Selain itu, dari canvassing.
  const refSource = isQuotation && pricetag ? pricetag : canvassing;

  return {
    unique_id: inq.unique_id,
    unique_code: inq.unique_code,
    status: inq.status,

    ref_code: refSource?.unique_code ?? null,
    ref_id: refSource?.unique_id ?? null,

    total_item: totalItem,
    completed_item: completedItem,
    progress: totalItem > 0 ? Number(((completedItem / totalItem) * 100).toFixed(2)) : 0,
  };
};

// Fetch canvassing + pricetag untuk banyak inquiry sekaligus (list/pagination)
export const getReferencesForInquiries = async (inquiries) => {
  const sourceDocuments = inquiries.map((inq) => inq.unique_code);

  const canvassings = await CanvassingModel.findMany({
    where: {
      source_document: { in: sourceDocuments },
    },
    select: {
      unique_id: true,
      unique_code: true,
      source_document: true,
      canvassing_item: {
        select: {
          catalogue_id: true,
          canvassing_vendor: {
            select: { id: true },
          },
        },
      },
    },
  });

  // Ambil pricetag berdasarkan reference_id = canvassing.unique_id (bukan inquiry.unique_id)
  const canvassingIds = canvassings.map((c) => c.unique_id);

  const pricetags =
    canvassingIds.length > 0
      ? await PriceTagModel.findMany({
          where: {
            reference_id: { in: canvassingIds },
          },
          select: {
            unique_id: true,
            unique_code: true,
            reference_id: true,
          },
        })
      : [];

  return { canvassings, pricetags };
};

// Ambil canvassing & pricetag yang cocok untuk 1 inquiry
export const findReferencesForInquiry = (inq, canvassings, pricetags) => {
  const canvassing = canvassings.find((c) => c.source_document === inq.unique_code) ?? null;
  const pricetag = canvassing ? (pricetags.find((p) => p.reference_id === canvassing.unique_id) ?? null) : null;

  return { canvassing, pricetag };
};

// Fetch canvassing + pricetag untuk 1 inquiry saja (dipakai di detail)
export const getReferenceForInquiry = async (inq) => {
  const canvassing = await CanvassingModel.findFirst({
    where: {
      source_document: inq.unique_code,
    },
    select: {
      unique_id: true,
      unique_code: true,
      source_document: true,
      canvassing_item: {
        select: {
          catalogue_id: true,
          canvassing_vendor: {
            select: { id: true },
          },
        },
      },
    },
  });

  let pricetag = null;
  if (inq.status === "quotation" && canvassing) {
    pricetag = await PriceTagModel.findFirst({
      where: {
        reference_id: canvassing.unique_id,
      },
      select: {
        unique_id: true,
        unique_code: true,
        reference_id: true,
      },
    });
  }

  return { canvassing, pricetag };
};
