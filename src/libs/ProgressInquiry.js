import CanvassingModel from "../models/scm/CanvassingModel";

// Hitung progress 1 inquiry berdasarkan canvassing yang match
export const calculateInquiryProgress = (inq, canvassing) => {
  const itemRequests = inq?.item_request || [];
  const totalItem = itemRequests.length;
  let completedItem = 0;

  if (canvassing && totalItem > 0) {
    // Bangun Set berisi catalogue_id yang sudah punya vendor (sekali saja, O(m))
    const completedCatalogueIds = new Set(
      canvassing.canvassing_item
        .filter((ci) => ci.canvassing_vendor && ci.canvassing_vendor.length > 0)
        .map((ci) => ci.catalogue_id),
    );

    // Loop sekali, lookup O(1) via Set (O(n))
    for (const item of itemRequests) {
      if (completedCatalogueIds.has(item.catalogue_id)) {
        completedItem++;
      }
    }
  }

  return {
    unique_id: inq.unique_id,
    unique_code: inq.unique_code,
    status: inq.status,

    ref_code: canvassing?.unique_code ?? null,
    ref_id: canvassing?.unique_id ?? null,

    total_item: totalItem,
    completed_item: completedItem,
    progress: totalItem > 0 ? Number(((completedItem / totalItem) * 100).toFixed(2)) : 0,
  };
};

// Fetch canvassing untuk banyak inquiry sekaligus (dipakai di list/pagination)
export const getCanvassingsBySourceDocuments = async (sourceDocuments) => {
  return CanvassingModel.findMany({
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
            select: { id: true }, // cukup buat cek length > 0
          },
        },
      },
    },
  });
};

// Fetch canvassing untuk 1 inquiry saja (dipakai di detail, lebih ringan)
export const getCanvassingBySourceDocument = async (sourceDocument) => {
  return CanvassingModel.findFirst({
    where: {
      source_document: sourceDocument,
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
};
