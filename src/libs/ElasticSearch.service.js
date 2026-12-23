import Elastic, { resolveElasticIndex } from "../config/ElasticSearch";
import { buildSearchV2Query } from "../helper/HelperSearchV2";

// export const SearchWithElastic = async ({ table, q, page = 1, limit = 10 }) => {
//   page = Number(page);
//   limit = Number(limit);

//   if (!table) {
//     throw new Error("table harus di isi");
//   }

//   const from = (page - 1) * limit;

//   const query = buildSearchV2Query({
//     table,
//     q,
//   });

//   if (!query.success) {
//     return {
//       success: false,
//       message: query.message,
//     };
//   }

//   const result = await Elastic.search({
//     index: table,
//     from,
//     size: limit,
//     query: query.message,
//   });

//   const data = result.hits.hits.map((item) => ({
//     id: item._id,
//     score: item._score,
//     ...item._source,
//   }));

//   const total = result.hits.total.value;

//   return {
//     data,
//     total,
//     total_page: Math.ceil(total / limit),
//   };
// };

export const SearchWithElastic = async ({ table, q, page = 1, limit = 10, column }) => {
  page = Number(page);
  limit = Number(limit);

  if (!table) throw new Error("table harus di isi");

  const from = (page - 1) * limit;

  let extraPOData = [];
  if (table === "purchase_order" && q) {
    const itemQuery = buildSearchV2Query({ table: "purchase_order_item", q });

    if (itemQuery.success) {
      const itemResult = await Elastic.search({
        index: resolveElasticIndex("purchase_order_item"),
        size: 1000,
        query: itemQuery.message,
      });

      // Ambil data purchase_order dari tiap item, dedupe by unique_id
      const seen = new Set();
      extraPOData = itemResult.hits.hits
        .map((h) => h._source?.purchase_order)
        .filter(Boolean)
        .filter((po) => {
          if (seen.has(po.unique_id)) return false;
          seen.add(po.unique_id);
          return true;
        });
    }
  }

  // Query utama ke index purchase_order
  const mainQuery = buildSearchV2Query({ table, q, column });
  if (!mainQuery.success) return { success: false, message: mainQuery.message };

  const result = await Elastic.search({
    index: resolveElasticIndex(table),
    from,
    size: limit,
    query: mainQuery.message,
  });

  const mainData = result.hits.hits.map((item) => ({
    id: item._id,
    score: item._score,
    ...item._source,
  }));

  // Merge: mainData + extraPOData, dedupe by unique_id
  const seenIds = new Set(mainData.map((d) => d.unique_id));
  const mergedExtra = extraPOData.filter((po) => !seenIds.has(po.unique_id)).map((po) => ({ score: 0, ...po })); // score 0 karena dari secondary search

  const data = [...mainData, ...mergedExtra];
  const total = result.hits.total.value + mergedExtra.length;

  return {
    data,
    total,
    total_page: Math.ceil(total / limit),
  };
};
