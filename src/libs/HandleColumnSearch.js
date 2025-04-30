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

export const handleColumn2 = (column) => {
  var orConditions = {};

  // Ubah setiap objek dalam array column
  const newColumn = column.map((condition) => {
    const newCondition = {};
    for (const key in condition) {
      if (Array.isArray(condition[key])) {
        newCondition[key] = { in: condition[key] };
      } else {
        newCondition[key] = condition[key];
      }
    }
    return newCondition;
  });

  orConditions.OR = newColumn;

  return orConditions;
};

export const handleKeyword = (fields, keyword) => {
  return fields.flatMap((field) => {
    const keys = field.split(".");

    // Deteksi apakah ada "some" dalam path
    const someIndex = keys.indexOf("some");

    const isOneToMany = someIndex !== -1;

    // Bangun struktur query berdasarkan apakah field termasuk one-to-many atau bukan
    const conditionContains = isOneToMany
      ? { [keys[someIndex - 1]]: { some: { [keys[someIndex + 1]]: { contains: keyword } } } }
      : keys.length > 1
      ? { [keys[0]]: { [keys[1]]: { contains: keyword } } }
      : { [field]: { contains: keyword } };

    return [conditionContains];
  });
};
