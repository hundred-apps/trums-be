import InquiriesModel from "../models/inventory_management/InquiriesModel";
import CanvassingModel from "../models/scm/CanvassingModel";

export const buildCreatedAtWhere = (start_date, end_date) => {
  if (!start_date && !end_date) return {};

  const created_at = {};

  if (start_date) created_at.gte = +start_date;
  if (end_date) created_at.lte = +end_date;

  return { created_at };
};

export const getInquiryCanvassingCoverage = async ({ start_date, end_date }) => {
  const inquiries = await InquiriesModel.findMany({
    where: {
      type: "sales_inquiry",
      ...buildCreatedAtWhere(start_date, end_date),
    },
    select: {
      unique_id: true,
      unique_code: true,
      created_at: true,
      item_request: {
        select: {
          catalogue_id: true,
        },
      },
    },
  });

  const inquiriesWithItem = inquiries
    .map((inquiry) => ({
      ...inquiry,
      item_ids: [...new Set(inquiry.item_request.map((item) => item.catalogue_id).filter(Boolean))],
    }))
    .filter((inquiry) => inquiry.item_ids.length > 0);

  if (inquiriesWithItem.length === 0) return [];

  const sourceDocuments = inquiriesWithItem.map((inquiry) => inquiry.unique_code).filter(Boolean);

  const canvassings = await CanvassingModel.findMany({
    where: {
      source_document: {
        in: sourceDocuments,
      },
    },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    select: {
      source_document: true,
      status: true,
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

  const latestCanvassing = new Map();

  for (const canvassing of canvassings) {
    if (!latestCanvassing.has(canvassing.source_document)) {
      latestCanvassing.set(canvassing.source_document, canvassing);
    }
  }

  return inquiriesWithItem.map((inquiry) => {
    const canvassing = latestCanvassing.get(inquiry.unique_code);

    const canvassedCatalogueIds = new Set(
      (canvassing?.canvassing_item || [])
        .filter((item) => item.canvassing_vendor.length > 0)
        .map((item) => item.catalogue_id),
    );

    return {
      unique_id: inquiry.unique_id,
      unique_code: inquiry.unique_code,
      created_at: inquiry.created_at,
      canvassing_status: canvassing?.status ?? null,
      total_item: inquiry.item_ids.length,
      canvassed_item: inquiry.item_ids.filter((catalogueId) => canvassedCatalogueIds.has(catalogueId)).length,
      canvassed_catalogue_ids: [...canvassedCatalogueIds],
    };
  });
};

export const getInquiryDetailsByIds = async (uniqueIds) => {
  if (!uniqueIds || uniqueIds.length === 0) return [];

  return InquiriesModel.findMany({
    where: {
      unique_id: {
        in: uniqueIds,
      },
    },
    select: {
      unique_id: true,
      unique_code: true,
      date: true,
      created_at: true,
      status: true,
      priority: true,
      description: true,
      reference: true,
      reference_id: true,
      request_by: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      request_to: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      location: {
        select: {
          unique_id: true,
          name: true,
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
        },
      },
      item_request: {
        select: {
          unique_id: true,
          catalogue_id: true,
          catalogue_name: true,
          request_qty: true,
          approved_qty: true,
          unit_name: true,
          description: true,
          catalogue: {
            select: {
              name: true,
              brand: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });
};
