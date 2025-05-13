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

export const handleColumn2 = (column, oneToManyFields = [], oneToOneFields = []) => {
  if (!Array.isArray(column) || column.length === 0) return false;

  const orConditions = { OR: [] };

  for (const condition of column) {
    const newCondition = {};

    for (const key in condition) {
      const value = condition[key];
      const isOneToMany = oneToManyFields.includes(key);
      const isOneToOne = oneToOneFields.includes(key);

      if (isOneToMany || isOneToOne) {
        if (typeof value === "object" && !Array.isArray(value) && value !== null) {
          const relationCondition = {};
          let hasConditions = false;

          for (const relKey in value) {
            const relValue = value[relKey];

            // Check for empty array or array containing only empty strings
            if (Array.isArray(relValue) && (relValue.length === 0 || relValue.every((item) => item === ""))) {
              return false;
            }

            // Check for empty string
            if (relValue === "") {
              return false;
            }

            if (Array.isArray(relValue)) {
              relationCondition[relKey] = { in: relValue };
            } else if (typeof relValue === "object" && relValue !== null) {
              relationCondition[relKey] = relValue;
            } else if (relValue !== undefined && relValue !== null) {
              relationCondition[relKey] = { equals: relValue };
            }

            hasConditions = true;
          }

          if (hasConditions) {
            newCondition[key] = isOneToMany ? { some: relationCondition } : relationCondition;
          }
        }
      } else {
        const cond = buildCondition(key, value);
        if (cond) Object.assign(newCondition, cond);
      }
    }

    if (Object.keys(newCondition).length > 0) {
      orConditions.OR.push(newCondition);
    }
  }

  return orConditions.OR.length > 0 ? orConditions : false;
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
