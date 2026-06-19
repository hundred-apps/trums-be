import Elastic from "../config/ElasticSearch";
import { buildSearchV2Query } from "../helper/HelperSearchV2";

export const SearchWithElastic = async ({ table, q, page = 1, limit = 10 }) => {
  page = Number(page);
  limit = Number(limit);

  if (!table) {
    throw new Error("table harus di isi");
  }

  const from = (page - 1) * limit;

  const query = buildSearchV2Query({
    table,
    q,
  });

  if (!query.success) {
    return {
      success: false,
      message: query.message,
    };
  }

  const result = await Elastic.search({
    index: table,
    from,
    size: limit,
    query: query.message,
  });

  const data = result.hits.hits.map((item) => ({
    id: item._id,
    score: item._score,
    ...item._source,
  }));

  const total = result.hits.total.value;

  return {
    data,
    total,
    total_page: Math.ceil(total / limit),
  };
};
