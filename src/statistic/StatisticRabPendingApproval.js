import CanvassingModel from "../models/scm/CanvassingModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import { buildCreatedAtWhere } from "../helper/HelperInquiryStatistic";

const select = {
  unique_id: true,
  unique_code: true,
  source_document: true,
  reference: true,
  reference_id: true,
  status: true,
  description: true,
  delivery_method: true,
  delivery_description: true,
  payment_term: true,
  tempo_value: true,
  tempo_unit: true,
  expired_price: true,
  note: true,
  status_cek: true,
  checked_at: true,
  version: true,
  created_at: true,
  updated_at: true,
  created_by: true,
  address: true,
  people: {
    select: {
      unique_id: true,
      name: true,
      phone: true,
    },
  },
  checked: {
    select: {
      unique_id: true,
      name: true,
      phone: true,
    },
  },
  canvassing_item: {
    select: {
      unique_id: true,
      catalogue_id: true,
      catalogue_name: true,
      unit_id: true,
      unit_name: true,
      quantity: true,
      unit_selling_price: true,
      total_selling_price: true,
      type_item: true,
      is_deleted: true,
      created_at: true,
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
      canvassing_vendor: {
        select: {
          unique_id: true,
          vendor_id: true,
          status: true,
          quantity: true,
          unit_name: true,
          unit_price: true,
          total_price: true,
          selling_price: true,
          total_selling_price: true,
          profit_nominal: true,
          fee_nominal: true,
          ongkir: true,
          is_deleted: true,
          created_at: true,
          vendor: {
            select: {
              unique_id: true,
              name: true,
              phone: true,
            },
          },
        },
      },
    },
  },
};

export const StatisticRabPendingApproval = async (data = {}) => {
  const { start_date, end_date } = data;
  const parsedOffset = Number.parseInt(data?.offset, 10);
  const parsedLimit = Number.parseInt(data?.limit, 10);

  const offset = Number.isNaN(parsedOffset) || parsedOffset < 1 ? 1 : parsedOffset;
  const limit = Number.isNaN(parsedLimit) || parsedLimit < 1 ? 10 : parsedLimit;

  const result = {
    total_rab: 0,
    total_pending_approval: 0,
    current_page: offset,
    total_page: 0,
    total_data: 0,
    rab: [],
  };

  const where = {
    status: "pending_approval",
    ...buildCreatedAtWhere(start_date, end_date),
  };

  const skip = (offset - 1) * limit;

  const [totalData, canvassings] = await Promise.all([
    CanvassingModel.count({ where }),
    CanvassingModel.findMany({
      where,
      orderBy: [{ created_at: "desc" }, { id: "desc" }],
      skip,
      take: limit,
      select,
    }),
  ]);

  result.total_rab = totalData;
  result.total_pending_approval = totalData;
  result.total_data = totalData;
  result.total_page = Math.ceil(totalData / limit);

  const sourceDocuments = [...new Set(canvassings.map((canvassing) => canvassing.source_document).filter(Boolean))];

  const sources =
    sourceDocuments.length > 0
      ? await InquiriesModel.findMany({
          where: {
            unique_code: {
              in: sourceDocuments,
            },
          },
          select: {
            unique_id: true,
            unique_code: true,
            status: true,
            priority: true,
            description: true,
            created_at: true,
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
            address: true,
          },
        })
      : [];

  const sourceMap = new Map(sources.map((source) => [source.unique_code, source]));

  result.rab = canvassings.map((canvassing) => {
    const items = (canvassing.canvassing_item || [])
      .filter((item) => item.is_deleted !== true)
      .map((item) => ({
        ...item,
        canvassing_vendor: (item.canvassing_vendor || [])
          .filter((vendor) => vendor.is_deleted !== true)
          .sort((a, b) => (a.created_at || 0) - (b.created_at || 0)),
      }))
      .sort((a, b) => (a.created_at || 0) - (b.created_at || 0));

    const vendorIds = new Set();

    items.forEach((item) => {
      item.canvassing_vendor.forEach((vendor) => {
        if (vendor.vendor_id) vendorIds.add(vendor.vendor_id);
      });
    });

    return {
      ...canvassing,
      source: canvassing.source_document ? sourceMap.get(canvassing.source_document) ?? null : null,
      total_item: items.length,
      total_vendor: vendorIds.size,
      total_selling_price: items.reduce((total, item) => total + (item.total_selling_price || 0), 0),
      canvassing_item: items,
    };
  });

  return result;
};
