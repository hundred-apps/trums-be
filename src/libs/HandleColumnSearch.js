import { SKIP_KEYS_BY_TABLE } from "../config/SkipKeysTables";

export const handleColumn = (column, oneToManyFields = []) => {
  if (!Array.isArray(column) || column.length === 0) return [];

  const firstItem = column[0];
  const transformedArray = [];

  for (const key in firstItem) {
    const values = firstItem[key];
    if (!Array.isArray(values) || values.length === 0) continue;

    const isRelation = oneToManyFields.includes(key);

    // Handle boolean array
    if (values.every((v) => typeof v === "boolean")) {
      if (isRelation) {
        transformedArray.push({
          [key]: {
            some: {
              OR: values.map((v) => ({ equals: v })),
            },
          },
        });
      } else {
        transformedArray.push({
          OR: values.map((v) => ({ [key]: { equals: v } })),
        });
      }
      continue;
    }

    // Handle null values
    if (values.includes("null")) {
      const nonNullValues = values.filter((v) => v !== "null");
      if (isRelation) {
        transformedArray.push({
          [key]: {
            some: {
              OR: [{ in: nonNullValues }, { equals: null }],
            },
          },
        });
      } else {
        transformedArray.push({
          OR: [{ [key]: { in: nonNullValues } }, { [key]: { equals: null } }],
        });
      }
      continue;
    }

    // Handle object or primitive values
    if (typeof values[0] === "object" && values[0] !== null) {
      const nestedConditions = {};

      for (const [nestedKey, nestedValues] of Object.entries(values[0])) {
        nestedConditions[nestedKey] = { in: nestedValues };
      }

      if (isRelation) {
        transformedArray.push({
          [key]: {
            some: nestedConditions,
          },
        });
      } else {
        transformedArray.push({
          [key]: nestedConditions,
        });
      }
    } else {
      if (isRelation) {
        transformedArray.push({
          [key]: {
            some: {
              in: values,
            },
          },
        });
      } else {
        transformedArray.push({
          [key]: { in: values },
        });
      }
    }
  }

  return transformedArray;
};

const processValue = (value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  // if (value === "null") return null;
  if (value === "") return null;
  return value;
};

// build
const buildCondition = (key, value, isRelation = false, oneToMany = [], oneToOne = [], parentPath = "") => {
  const fullPath = parentPath ? `${parentPath}.${key}` : key;

  const isOneToMany = Array.isArray(oneToMany) && oneToMany.includes(fullPath);
  const isOneToOne = Array.isArray(oneToOne) && oneToOne.includes(fullPath);

  // NEW: handle nested relation object, contoh:
  // { inventory_movement_item: { invoice_items: ["not null"] } }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const nestedWhere = {};

    for (const subKey of Object.keys(value)) {
      const subCondition = buildCondition(
        subKey,
        value[subKey],
        false,
        oneToMany,
        oneToOne,
        fullPath, // path saat ini jadi parent buat level berikutnya
      );

      if (subCondition === null) continue;
      Object.assign(nestedWhere, subCondition);
    }

    if (isOneToMany) {
      return { [key]: { some: nestedWhere } };
    }
    if (isOneToOne) {
      return { [key]: { is: nestedWhere } };
    }
    return { [key]: nestedWhere };
  }

  value = processValue(value);

  // Handle explicit "not null" keyword
  if (value === "not null") {
    if (isOneToMany) return { [key]: { some: {} } };
    if (isOneToOne) return { [key]: { isNot: null } };
    return { [key]: { not: null } };
  }

  if (value === null) {
    if (isOneToMany) return { [key]: { none: {} } };
    if (isOneToOne) return { [key]: null };
    return null;
  }

  if (Array.isArray(value)) {
    const processed = value
      .filter((v) => {
        if (typeof v === "string") return v.trim() !== "";
        return v !== null && v !== undefined;
      })
      .map((v) => {
        if (typeof v === "string") v = v.trim();
        return processValue(v);
      });

    const hasNull = value.includes("null");
    const hasNotNull = value.includes("not null");
    const nonNullValues = processed.filter((v) => v !== null && v !== "not null");

    if (processed.length === 0) return null;

    const conditions = [];

    if (hasNotNull) {
      if (isOneToMany) conditions.push({ [key]: { some: {} } });
      else if (isOneToOne) conditions.push({ [key]: { isNot: null } });
      else conditions.push({ [key]: { not: null } });
    }

    if (hasNull) {
      if (isOneToMany) conditions.push({ [key]: { none: {} } });
      else conditions.push({ [key]: null }); // oneToOne & field biasa sama
    }

    if (nonNullValues.length > 0 && !hasNull && !hasNotNull) {
      conditions.push({ [key]: { in: nonNullValues } });
    }

    if (conditions.length === 1) return conditions[0];
    return { OR: conditions };
  }

  return isRelation ? value : { [key]: { equals: value } };
};

// build end

export const handleColumn2 = (table, column, oneToMany = [], oneToOne = [], parentPath = "") => {
  if (!Array.isArray(column) || column.length === 0) return false;

  const skippedKeys = SKIP_KEYS_BY_TABLE[table] || [];
  const orConditions = [];

  for (const condition of column) {
    const newCondition = {};

    for (const key in condition) {
      if (skippedKeys.includes(key)) continue;

      const value = condition[key];
      const fullPath = parentPath ? `${parentPath}.${key}` : key; // NEW

      // case 1: kolom langsung
      if (Array.isArray(value) || typeof value !== "object" || value === null) {
        const conditionResult = buildCondition(
          key,
          value,
          false,
          oneToMany.includes(fullPath) ? [key] : oneToMany, // NEW
          oneToOne.includes(fullPath) ? [key] : oneToOne, // NEW
        );

        if (conditionResult) {
          Object.assign(newCondition, conditionResult);
        }
      }

      // case 2: relasi (object)
      else if (typeof value === "object") {
        const relationConditions = {};

        for (const relKey in value) {
          const relValue = value[relKey];
          const relFullPath = `${fullPath}.${relKey}`; // NEW

          if (typeof relValue === "object" && !Array.isArray(relValue)) {
            const nested = handleColumn2(
              table,
              [{ [relKey]: relValue }],
              oneToMany,
              oneToOne,
              fullPath, // NEW: teruskan path context
            );
            if (nested && nested.length > 0) {
              relationConditions[relKey] = nested[0][relKey];
            }
          } else {
            const conditionResult = buildCondition(
              relKey,
              relValue,
              true,
              oneToMany.includes(relFullPath) ? [relKey] : oneToMany, // NEW
              oneToOne.includes(relFullPath) ? [relKey] : oneToOne, // NEW
            );
            if (conditionResult && conditionResult[relKey]) {
              relationConditions[relKey] = conditionResult[relKey];
            }
          }
        }

        if (Object.keys(relationConditions).length > 0) {
          if (key === "pricetag_condition") {
            newCondition[key] = { some: relationConditions };
          } else if (oneToMany.includes(fullPath)) {
            // CHANGED dari oneToMany.includes(key)
            newCondition[key] = { some: relationConditions };
          } else if (oneToOne.includes(fullPath)) {
            // NEW
            newCondition[key] = { is: relationConditions };
          } else {
            newCondition[key] = relationConditions;
          }
        }
      }
    }

    if (Object.keys(newCondition).length > 0) {
      orConditions.push(newCondition);
    }
  }

  return orConditions.length > 0 ? orConditions : false;
};

// Helper: build nested object dari array keys
// ['pricetag', 'owner', 'name'] → { pricetag: { owner: { name: { contains: keyword } } } }
export const buildNestedQuery = (keys, value) => {
  if (keys.length === 1) return { [keys[0]]: value };
  return { [keys[0]]: buildNestedQuery(keys.slice(1), value) };
};

export const handleKeyword = (fields, keyword) => {
  return fields.flatMap((field) => {
    const keys = field.split(".");

    const someIndex = keys.indexOf("some");
    const inIndex = keys.indexOf("in");
    const enumIndex = keys.indexOf("enum");

    if (inIndex !== -1) {
      if (!isNaN(Number(keyword))) {
        return [{ [keys[inIndex - 1]]: { in: [Number(keyword)] } }];
      } else {
        return [];
      }
    } else if (enumIndex !== -1) {
      if (isNaN(Number(keyword))) {
        return [{ [keys[enumIndex - 1]]: { in: [keyword] } }];
      } else {
        return [];
      }
    } else if (someIndex !== -1) {
      return [
        {
          [keys[someIndex - 1]]: {
            some: {
              [keys[someIndex + 1]]: { contains: keyword },
            },
          },
        },
      ];
    } else if (keys.length > 1) {
      // ✅ Sekarang handle semua level kedalaman
      return [buildNestedQuery(keys, { contains: keyword })];
    } else {
      return [{ [field]: { contains: keyword } }];
    }
  });
};
