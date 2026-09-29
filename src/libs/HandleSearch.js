import { SKIP_KEYS_BY_TABLE } from "../config/SkipKeysTables";
import TableConfig from "../config/TableConfig";
import { MAX_SORT_CANDIDATES } from "../config/ManualRelationSearch";
import { buildOrderBy, dynamicSortForManual, HelperFilter, HelperRelation, Sanitize } from "../helper/HelperSearch";
import {
  fetchPageSortedByManualReference,
  getManualSortConfig,
  searchManualReference,
} from "../helper/HelperSearchReference";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import { BlockColumnSearch } from "./BlockColumnSearch";
import { handleKeyword, handleColumn2 } from "./HandleColumnSearch";

export const handleTableSearch = async (table, column, keyword, sort, skip, limit, filter, relation) => {
  const config = TableConfig[table];
  const ColumnAllowedSortManual = [
    "source",
    "reference",
    "reference_data",
    "total_canvassing_vendor",
    "total_invoice",
    "total_po",
    "total_harga_jual",
    "total_harga_beli",
    "biaya_lain_lain",
    "ppn_masukan",
    "ppn_keluaran",
    "total_fee",
    "profit",
    "data_reference",
  ];

  // if (keyword) {
  //   var sanitasi = await Sanitize(keyword);

  //   keyword = sanitasi;
  // }

  const order = buildOrderBy(sort, ColumnAllowedSortManual);

  const InquiryCanvassing = [];

  if (!config) throw new Error(`Table configuration not found for ${table}`);

  const dataColumn = await handleColumn2(table, column, config.oneToMany, config.oneToOne);
  let orConditions = [];

  const hasCanvassingSource = column?.some(
    (item) => item.canvassing?.source || item.canvassing_item?.canvassing?.source,
  );

  if (hasCanvassingSource) {
    return {
      data: [],
      total: 0,
      total_page: 0,
      column: dataColumn,
      ess: true,
    };
  }

  if (keyword) {
    orConditions = handleKeyword(config.searchFields, keyword);

    // field yang relasinya manual (ex: data_reference) tidak bisa searched langsung di prisma
    const manualReferenceConditions = await searchManualReference(table, keyword);

    if (manualReferenceConditions.length > 0) {
      orConditions = [...orConditions, ...manualReferenceConditions];
    }
  }

  var searchConditions = {
    OR: [...(orConditions.length ? orConditions : [])],
    AND: [],
  };

  if (dataColumn && table === "canvassing" && dataColumn.some((d) => d.inquiries)) {
    // handle canvassing jika ada type untuk inquiries
    if (table === "canvassing" && dataColumn.some((d) => d.inquiries)) {
      for (const col of dataColumn) {
        if (col.inquiries) {
          const orConditions = Object.entries(col.inquiries).map(([key, value]) => ({
            [key]: value,
          }));

          const findInquiry = await InquiriesModel.findMany({
            where: { OR: orConditions },
            select: { unique_code: true },
          });

          InquiryCanvassing.push(...findInquiry.map((f) => f.unique_code));
          delete col.inquiries;
        }
      }
    }

    searchConditions = { ...searchConditions, ...Object.assign({}, ...dataColumn) };

    const srcDocs = searchConditions.source_document?.in || [];

    if (InquiryCanvassing.length > 0 && table === "canvassing") {
      searchConditions.source_document = {
        in: srcDocs.length ? srcDocs.filter((src) => InquiryCanvassing.includes(src)) : [...InquiryCanvassing],
      };
    } else if (InquiryCanvassing.length === 0 && table === "canvassing") {
      return {
        data: [],
        total: 0,
        total_page: Math.ceil(0 / +limit),
      };
    }
  } else {
    if (dataColumn.length > 0 && table !== "contacts" && dataColumn)
      searchConditions = { ...searchConditions, ...Object.assign({}, ...dataColumn) };
  }

  if (filter) {
    const newFilter = await HelperFilter(filter, ColumnAllowedSortManual);

    if (Object.keys(newFilter).length > 0) {
      searchConditions.AND.push(newFilter);
    }
  }

  const { reference, ...Datarelation } = relation;

  if (table === "pricetag") {
    Datarelation.pricetag_item = { ...Datarelation.pricetag_item, skip: parseInt(skip), take: parseInt(limit) };
  }

  const queryOptions = {
    orderBy: order,
    include: Datarelation,
    skip: +skip,
    take: +limit,
  };

  if (searchConditions.OR.length === 0) delete searchConditions.OR;

  if (Object.keys(searchConditions).length > 0) {
    queryOptions.where = searchConditions;
  }

  let findColumn = [];

  if (dataColumn && table === "contacts") {
    findColumn = await config.model.findMany({
      where: { AND: dataColumn, ...searchConditions },
    });
  }

  if (table === "units") {
    queryOptions.distinct = ["name"];
    queryOptions.where = {
      ...queryOptions.where,
      is_active: true,
    };

    delete queryOptions.include;
  }

  // sort field manual (misal data_reference.id): bukan kolom prisma, jadi tidak bisa di orderBy.
  // harus two-phase -> tentukan isi halaman dulu, baru ambil barisnya.
  const manualSortConfig = getManualSortConfig(table, sort?.column);

  let data = null;
  let manualSortApplied = false;

  if (manualSortConfig) {
    try {
      const result = await fetchPageSortedByManualReference({
        model: config.model,
        table,
        sortConfig: manualSortConfig,
        where: queryOptions.where,
        include: queryOptions.include,
        skip: +skip,
        limit: +limit,
        order: sort?.order,
      });

      if (result) {
        data = result.data;
        manualSortApplied = true;
      }
    } catch (error) {
      console.error(`[MANUAL_SORT] ${table}:`, error.message);
    }
  }

  if (!manualSortApplied) {
    data = await config.model.findMany(queryOptions);
  }

  if (table === "contacts") {
    const merged = [...findColumn, ...data];

    data = merged.filter((item, index, self) => {
      const sameId = self.filter((v) => v.id === item.id);

      // jika tidak duplikat → simpan
      if (sameId.length === 1) return true;

      // jika duplikat dan ada yang punya parent → simpan yang punya parent
      const withParent = sameId.find((v) => v.parent != null);
      if (withParent) {
        return item === withParent;
      }

      // jika duplikat tapi tidak ada parent sama sekali → ambil satu saja (index pertama)
      return self.findIndex((v) => v.id === item.id) === index;
    });
  }

  if (table === "address" && keyword) {
    findColumn = await config.model.findMany({
      where: {
        OR: [
          {
            address_name: {
              contains: keyword,
            },
          },
          {
            street: {
              contains: keyword,
            },
          },
        ],
      },
    });

    const merged = [...findColumn, ...data];

    data = [...new Map(merged.map((item) => [item.id, item])).values()];
  }

  // get relations
  await HelperRelation(data, table, reference);

  var total;
  if (table === "contacts" && dataColumn) {
    total = data.length;
  } else if (table === "units") {
    total = (
      await config.model.groupBy({
        by: ["name"],
        ...(queryOptions.where && { where: queryOptions.where }),
      })
    ).length;
  } else if (table === "address" && keyword) {
    total = data.length;
  } else {
    total = await config.model.count({
      ...(queryOptions.where && { where: queryOptions.where }),
    });
  }

  if (sort !== null && !manualSortApplied) {
    if (ColumnAllowedSortManual.includes(sort.column)) {
      data.sort(dynamicSortForManual(sort.column, sort.order, ColumnAllowedSortManual));
    }
  }

  // UNTUK HANDLE RELATION NON LINK
  // if (hasFiltered) {
  //   data = filteredData;
  //   total = filteredData.length;
  // }

  return {
    data,
    total,
    total_page: Math.ceil(total / +limit),
    column: dataColumn,
    sort: order,
  };
};
