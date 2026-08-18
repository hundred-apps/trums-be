import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";

export const getReferencePricetagItem = async (existingData) => {
  existingData.data_reference = null;

  if (existingData?.reference_id && existingData?.reference) {
    switch (existingData.reference) {
      case "canvassing_item":
        const findRef = await CanvassingItemModel.findUnique({
          where: { unique_id: existingData.reference_id },
          include: {
            canvassing: true,
            canvassing_vendor: {
              include: {
                catalogue: {
                  include: {
                    brand: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
                vendor: true,
              },
            },
          },
        });

        if (findRef) existingData.data_reference = findRef;
        break;

      default:
        break;
    }
  }
};

// ─── Elasticsearch search ──────────────────────────────────────────────
export const searchPricetagItemFromElastic = async (esClient, keyword, limit, skip) => {
  const mustClauses = [{ term: { "pricetag.type": "in" } }];

  if (keyword) {
    mustClauses.push({
      multi_match: {
        query: keyword,
        fields: ["catalogue.name", "catalogue.brand.name"],
        type: "best_fields",
        fuzziness: "AUTO",
        prefix_length: 2,
        operator: "or",
      },
    });
  }

  const response = await esClient.search({
    index: "pricetag_item",
    body: {
      from: skip,
      size: limit,
      query: { bool: { must: mustClauses } },
      track_total_hits: true,
    },
  });

  const hits = response.hits.hits;
  const total = response.hits.total.value;

  return {
    items: hits.map((h) => h._source),
    total,
  };
};
