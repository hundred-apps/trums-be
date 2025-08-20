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
  // Skip empty values
  if (value === "" || (Array.isArray(value) && value.length === 0)) return null;

  // Handle array with single empty string
  if (Array.isArray(value) && value.length === 1 && value[0] === "") return null;

  return value;
};

const buildCondition = (key, value, isRelation = false) => {
  value = processValue(value);
  if (value === null) return null;

  if (Array.isArray(value)) {
    // Filter out empty strings and process null values
    const filtered = value.filter((v) => v !== "");
    if (filtered.length === 0) return null;

    if (filtered.includes("null")) {
      const nonNull = filtered.filter((v) => v !== "null");
      return {
        OR: [
          ...(nonNull.length > 0
            ? [
                {
                  [key]: {
                    in: typeof nonNull[0] === "boolean" ? undefined : nonNull,
                    equals: typeof nonNull[0] === "boolean" ? nonNull[0] : undefined,
                  },
                },
              ]
            : []),
          { [key]: { equals: null } },
        ],
      };
    }

    return {
      [key]: {
        in: typeof filtered[0] === "boolean" ? undefined : filtered,
        equals: typeof filtered[0] === "boolean" ? filtered[0] : undefined,
      },
    };
  }

  return isRelation ? value : { [key]: value };
};

export const handleColumn2 = (column) => {
  if (!Array.isArray(column) || column.length === 0) return false;

  const orConditions = [];

  for (const condition of column) {
    const newCondition = {};

    // kumpulan AND untuk kolom langsung (bukan relasi)
    const andDirectFields = [];

    for (const key in condition) {
      const value = condition[key];

      // case 1: kolom langsung (value array)
      if (Array.isArray(value)) {
        if (value.length === 0 || value.every((item) => item === "")) return false;

        andDirectFields.push({ [key]: { in: value } });
      }

      // case 2: relasi (value object)
      else if (typeof value === "object" && value !== null) {
        const relationCondition = { AND: [] };

        for (const relKey in value) {
          const relValue = value[relKey];

          if (Array.isArray(relValue)) {
            if (relValue.length === 0 || relValue.every((item) => item === "")) return false;
            relationCondition.AND.push({ [relKey]: { in: relValue } });
          } else if (relValue !== undefined && relValue !== null && relValue !== "") {
            relationCondition.AND.push({ [relKey]: { equals: relValue } });
          }
        }

        if (relationCondition.AND.length > 0) {
          newCondition[key] = relationCondition;
        }
      }
    }

    // kalau ada field langsung, bungkus jadi AND
    if (andDirectFields.length > 0) {
      orConditions.push({ AND: andDirectFields });
    }

    // kalau ada relasi, masukin langsung
    if (Object.keys(newCondition).length > 0) {
      orConditions.push(newCondition);
    }
  }

  return orConditions.length > 0 ? { OR: orConditions } : false;
};

export const handleKeyword = (fields, keyword) => {
  return fields.flatMap((field) => {
    const keys = field.split(".");

    // Deteksi apakah ada "some" atau "in" dalam path
    const someIndex = keys.indexOf("some");
    const inIndex = keys.indexOf("in");
    const enumIndex = keys.indexOf("enum");

    if (inIndex !== -1) {
      if (!isNaN(Number(keyword))) {
        return [
          {
            [keys[inIndex - 1]]: {
              in: [Number(keyword)],
            },
          },
        ];
      } else {
        return [];
      }
    } else if (enumIndex !== -1) {
      if (isNaN(Number(keyword))) {
        return [
          {
            [keys[enumIndex - 1]]: {
              in: [keyword],
            },
          },
        ];
      } else {
        return [];
      }
    } else if (someIndex !== -1) {
      // Handle one-to-many relation dengan some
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
      // Handle nested field biasa
      return [
        {
          [keys[0]]: {
            [keys[1]]: { contains: keyword },
          },
        },
      ];
    } else {
      // Handle field tunggal
      return [
        {
          [field]: { contains: keyword },
        },
      ];
    }
  });
};
