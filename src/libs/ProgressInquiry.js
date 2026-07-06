import PriceTagModel from "../models/PricetagModel";
import CanvassingModel from "../models/scm/CanvassingModel";

// Hitung progress 1 inquiry berdasarkan canvassing ATAU pricetag (tergantung status)
export const calculateInquiryProgress = (inq, refData) => {
  const itemRequests = inq?.item_request || [];
  const totalItem = itemRequests.length;
  let completedItem = 0;

  const isQuotation = inq?.status === "quotation";
  // Ambil array item sesuai sumbernya
  const refItems = isQuotation ? refData?.pricetag_item : refData?.canvassing_item;

  if (refData && refItems && totalItem > 0) {
    const completedCatalogueIds = new Set(
      refItems
        .filter((ri) =>
          isQuotation
            ? ri.pricetag_vendor && ri.pricetag_vendor.length > 0 // TODO: sesuaikan nama field vendor di pricetag_item
            : ri.canvassing_vendor && ri.canvassing_vendor.length > 0,
        )
        .map((ri) => ri.catalogue_id),
    );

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

    ref_code: refData?.unique_code ?? null,
    ref_id: refData?.unique_id ?? null,

    total_item: totalItem,
    completed_item: completedItem,
    progress: totalItem > 0 ? Number(((completedItem / totalItem) * 100).toFixed(2)) : 0,
  };
};

// Fetch reference data (canvassing atau pricetag) untuk banyak inquiry sekaligus
export const getReferencesForInquiries = async (inquiries) => {
  const quotationInquiries = inquiries.filter((inq) => inq.status === "quotation");
  const otherInquiries = inquiries.filter((inq) => inq.status !== "quotation");

  const sourceDocuments = otherInquiries.map((inq) => inq.unique_code);
  const referenceIds = quotationInquiries.map((inq) => inq.unique_id);

  const [canvassings, pricetags] = await Promise.all([
    sourceDocuments.length > 0
      ? CanvassingModel.findMany({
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
        })
      : [],
    referenceIds.length > 0
      ? PriceTagModel.findMany({
          where: {
            reference_id: { in: referenceIds },
          },
          select: {
            unique_id: true,
            unique_code: true,
            reference_id: true,
            pricetag_item: {
              select: {
                catalogue_id: true,
                pricetag_vendor: {
                  // TODO: sesuaikan nama relasi vendor di pricetag_item
                  select: { id: true },
                },
              },
            },
          },
        })
      : [],
  ]);

  return { canvassings, pricetags };
};

// Ambil reference yang cocok untuk 1 inquiry, dari kumpulan canvassings & pricetags
export const findReferenceForInquiry = (inq, canvassings, pricetags) => {
  if (inq.status === "quotation") {
    return pricetags.find((p) => p.reference_id === inq.unique_id) ?? null;
  }
  return canvassings.find((c) => c.source_document === inq.unique_code) ?? null;
};

// Fetch reference untuk 1 inquiry saja (dipakai di detail, lebih ringan)
export const getReferenceForInquiry = async (inq) => {
  if (inq.status === "quotation") {
    return PriceTagModel.findFirst({
      where: {
        reference_id: inq.unique_id,
      },
      select: {
        unique_id: true,
        unique_code: true,
        reference_id: true,
        pricetag_item: {
          select: {
            catalogue_id: true,
            pricetag_vendor: {
              select: { id: true },
            },
          },
        },
      },
    });
  }

  return CanvassingModel.findFirst({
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
};
