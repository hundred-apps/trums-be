import { MANUAL_RELATION_SEARCH, MAX_REFERENCE_IDS, MAX_SORT_CANDIDATES } from "../config/ManualRelationSearch";
import { buildNestedQuery } from "../libs/HandleColumnSearch";

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

const getValue = (obj, path) => path.reduce((acc, key) => acc?.[key], obj);

const buildKeywordCondition = (field, keyword) => {
  if (field.includes(".")) {
    return buildNestedQuery(field.split("."), { contains: keyword });
  }

  return { [field]: { contains: keyword } };
};

const findIdsByKeyword = async (model, searchFields, keyword) => {
  const found = await model.findMany({
    where: { OR: searchFields.map((field) => buildKeywordCondition(field, keyword)) },
    select: { unique_id: true },
    take: MAX_REFERENCE_IDS,
  });

  return found.map((item) => item.unique_id).filter(Boolean);
};

/**
 * Cari keyword pada field yang relasinya manual (misal `data_reference` di item_request_trail).
 *
 * Field ini tidak punya relasi prisma, jadi tidak bisa langsung dipakai di `where`.
 * Solusinya: keyword dipakai untuk query model target dulu, unique_id nya
 * lalu dimasukan ke where table utama sebagai { reference, reference_id: { in: [...] } }.
 *
 * Mengembalikan array condition prisma (bukan query ke table utama),
 * sehingga pagination & total tetap dihitung database.
 */
export const searchManualReference = async (table, rawKeyword) => {
  if (!table || !rawKeyword || typeof rawKeyword !== "string") return [];

  const tableConfig = MANUAL_RELATION_SEARCH[table];
  if (!tableConfig) return [];

  const keyword = rawKeyword.trim();
  if (!keyword) return [];

  const results = await Promise.all(
    Object.values(tableConfig).map(async (fieldConfig) => {
      const { referenceField, targetField, groups = {} } = fieldConfig;

      const conditions = await Promise.all(
        Object.entries(groups).map(async ([groupKey, group]) => {
          const refs = group.refs ?? [groupKey];

          try {
            const ids = await findIdsByKeyword(group.model, group.searchFields, keyword);
            if (ids.length === 0) return null;

            return {
              [referenceField]: refs.length > 1 ? { in: refs } : refs[0],
              [targetField]: { in: ids },
            };
          } catch (error) {
            return null;
          }
        }),
      );

      return conditions.filter(Boolean);
    }),
  );

  return results.flat();
};

/**
 * Ambil info sorting untuk field manual dari `sort.column`.
 *
 *   "data_reference.id"      → { fieldKey: "data_reference", path: ["id"] }
 *   "data_reference"         → { fieldKey: "data_reference", path: [defaultSortField] }
 *   "data_reference.a.b"     → { fieldKey: "data_reference", path: ["a","b"] }
 *   kolom biasa / table lain → null
 */
export const getManualSortConfig = (table, column) => {
  if (!table || !column || typeof column !== "string") return null;

  const [fieldKey, ...path] = column.split(".");
  const fieldConfig = MANUAL_RELATION_SEARCH[table]?.[fieldKey];
  if (!fieldConfig) return null;

  if (path.length === 0) {
    return fieldConfig.defaultSortField ? { fieldKey, path: [fieldConfig.defaultSortField] } : null;
  }

  if (!path.every((key) => IDENTIFIER.test(key))) return null;

  return { fieldKey, path };
};

// prisma tidak menerima dotted path di `select`, jadi harus dibangun jadi nested
//   ["inventory_movement","unique_code"] → { inventory_movement: { select: { unique_code: true } } }
const buildSelectFromPath = (path) => {
  const [key, ...rest] = path;

  if (rest.length === 0) return { [key]: true };

  return { [key]: { select: buildSelectFromPath(rest) } };
};

// map nilai reference -> model target, sekali saja per panggilan
const buildModelByReference = (groups) => {
  const map = new Map();

  for (const [groupKey, group] of Object.entries(groups)) {
    for (const ref of group.refs ?? [groupKey]) {
      map.set(ref, group.model);
    }
  }

  return map;
};

/**
 * Resolve nilai sort tiap kandidat dari isi field manualnya.
 *
 * candidates = [{ unique_id, reference, reference_id }, ...]
 * return     = { "<unique_id kandidat>": nilai }   (kandidat tanpa relasi tidak masuk map)
 */
export const resolveManualSortValues = (table, sortConfig, candidates) => {
  if (!sortConfig || !Array.isArray(candidates) || candidates.length === 0) return Promise.resolve({});

  const fieldConfig = MANUAL_RELATION_SEARCH[table]?.[sortConfig.fieldKey];
  if (!fieldConfig) return Promise.resolve({});

  const { referenceField, targetField, groups = {} } = fieldConfig;
  const { path } = sortConfig;
  const select = { unique_id: true, ...buildSelectFromPath(path) };

  // kumpulkan unique_id target per model -> 1 query per model, bukan per baris
  const modelByReference = buildModelByReference(groups);
  const idsByModel = new Map();

  for (const candidate of candidates) {
    const model = modelByReference.get(candidate[referenceField]);
    const targetId = candidate[targetField];
    if (!model || !targetId) continue;

    if (!idsByModel.has(model)) idsByModel.set(model, new Set());
    idsByModel.get(model).add(targetId);
  }

  if (idsByModel.size === 0) return Promise.resolve({});

  return Promise.all(
    Array.from(idsByModel, ([model, ids]) =>
      model
        .findMany({ where: { unique_id: { in: Array.from(ids) } }, select })
        .catch(() => []),
    ),
  ).then((rows) => {
    const values = {};

    for (const row of rows.flat()) {
      if (row?.unique_id) values[row.unique_id] = getValue(row, path) ?? null;
    }

    return values;
  });
};

const compareValues = (a, b) => (typeof a === "string" && typeof b === "string" ? a.localeCompare(b) : a - b);

/**
 * Ambil satu halaman data yang sudah terurut berdasarkan field manual (misal `data_reference.id`).
 *
 * Sort manual biasa (`dynamicSortForManual`) jalan SETELAH skip/take, jadi cuma mengurutkan
 * isi halaman sekarang dan urutannya tidak nyambung antar halaman. Karena `data_reference`
 * bukan kolom prisma, tidak bisa dipakai di `orderBy` — jadi isinya ditulis manual.
 *
 * Solusinya two phase:
 *   phase 1 - ambil semua kandidat, resolve nilai sortnya, urutkan, tentukan id halaman ini
 *   phase 2 - ambil baris-baris id itu saja (tanpa skip/take), rapikan urutannya
 *
 * Return `null` kalau tidak bisa dijamin benar (kandidat melebihi batas), supaya pemanggil
 * turun ke perilaku lama.
 */
export const fetchPageSortedByManualReference = async ({
  model,
  table,
  sortConfig,
  where,
  include,
  skip,
  limit,
  order,
}) => {
  const fieldConfig = MANUAL_RELATION_SEARCH[table]?.[sortConfig?.fieldKey];
  if (!fieldConfig) return null;

  const { referenceField, targetField } = fieldConfig;
  const direction = order?.toLowerCase() === "asc" ? "asc" : "desc";

  const candidates = await model.findMany({
    where,
    select: { unique_id: true, [referenceField]: true, [targetField]: true },
    orderBy: { created_at: "asc" },
    take: MAX_SORT_CANDIDATES + 1,
  });

  // lewat batas: baris yang ter-capped bisa punya nilai sort terkecil,
  // jadi urutannya bisa salah -> jangan ditebak, turun ke perilaku lama
  if (candidates.length > MAX_SORT_CANDIDATES) {
    console.warn(
      `[MANUAL_SORT] ${table}: kandidat ${candidates.length} melebihi batas ${MAX_SORT_CANDIDATES}, sort per halaman dipakai`,
    );
    return null;
  }

  // di luar rentang -> tidak ada yang perlu di-sort, hemat query ke model target
  if (skip >= candidates.length) return { data: [] };

  const sortValues = await resolveManualSortValues(table, sortConfig, candidates);

  const sorted = [...candidates].sort((a, b) => {
    const valA = sortValues[a[targetField]] ?? null;
    const valB = sortValues[b[targetField]] ?? null;

    // null / tanpa relasi selalu di akhir, sama seperti dynamicSortForManual
    if (valA == null && valB == null) return 0;
    if (valA == null) return 1;
    if (valB == null) return -1;

    const result = compareValues(valA, valB);
    return direction === "asc" ? result : -result;
  });

  const pageIds = sorted.slice(skip, skip + limit).map((candidate) => candidate.unique_id);
  if (pageIds.length === 0) return { data: [] };

  const andConditions = [where, { unique_id: { in: pageIds } }].filter(
    (condition) => condition && Object.keys(condition).length > 0,
  );

  const data = await model.findMany({
    where: { AND: andConditions },
    include,
  });

  // rapikan sesuai hasil sorting, pakai posisi (bukan comparator nilai)
  const position = new Map(pageIds.map((id, index) => [id, index]));
  data.sort((a, b) => (position.get(a.unique_id) ?? 0) - (position.get(b.unique_id) ?? 0));

  return { data };
};
