import CanvassingModel from "../models/scm/CanvassingModel";

// Hitung progress 1 inquiry berdasarkan canvassing yang match
export const calculateInquiryProgress = (inq, canvassing) => {
  const totalItem = inq.item_request.length;
  let completedItem = 0;

  if (canvassing) {
    completedItem = inq.item_request.filter((item) => {
      const canvassingItem = canvassing.canvassing_item.find((ci) => ci.catalogue_id === item.catalogue_id);
      return canvassingItem && canvassingItem.canvassing_vendor && canvassingItem.canvassing_vendor.length > 0;
    }).length;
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
    include: {
      canvassing_item: {
        include: {
          canvassing_vendor: true,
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
    include: {
      canvassing_item: {
        include: {
          canvassing_vendor: true,
        },
      },
    },
  });
};
