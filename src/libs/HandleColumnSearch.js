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

export const handleColumn2 = (column, oneToManyFields = [], oneToOneFields = []) => {
  if (!Array.isArray(column) || column.length === 0) return false;

  const orConditions = {};

  const newColumn = column.map((condition) => {
    const newCondition = {};

    for (const key in condition) {
      const value = condition[key];

      // Skip jika value adalah array kosong, string kosong, atau array yang hanya berisi string kosong
      if ((Array.isArray(value) && (value.length === 0 || (value.length === 1 && value[0] === ""))) || value === "") {
        continue;
      }

      const isOneToMany = oneToManyFields.includes(key);
      const isOneToOne = oneToOneFields.includes(key);

      // --- One-to-Many
      if (isOneToMany && typeof value === "object" && !Array.isArray(value) && value !== null) {
        const someCondition = {};

        for (const relKey in value) {
          const relValues = value[relKey];

          // Skip jika relValues adalah array kosong, string kosong, atau array yang hanya berisi string kosong
          if (
            (Array.isArray(relValues) && (relValues.length === 0 || (relValues.length === 1 && relValues[0] === ""))) ||
            relValues === ""
          ) {
            continue;
          }

          if (Array.isArray(relValues) && relValues.includes("null")) {
            const nonNull = relValues.filter((v) => v !== "null" && v !== "");
            someCondition.OR = [
              ...(nonNull.length > 0
                ? [
                    {
                      [relKey]: {
                        in: typeof nonNull[0] === "boolean" ? undefined : nonNull,
                        equals: typeof nonNull[0] === "boolean" ? nonNull[0] : undefined,
                      },
                    },
                  ]
                : []),
              { [relKey]: { equals: null } },
            ];
          } else {
            // Filter out empty strings from array
            const filteredValues = Array.isArray(relValues) ? relValues.filter((v) => v !== "") : relValues;
            if (Array.isArray(filteredValues) && filteredValues.length === 0) continue;

            someCondition[relKey] = {
              in: Array.isArray(filteredValues) && typeof filteredValues[0] === "boolean" ? undefined : filteredValues,
              equals:
                Array.isArray(filteredValues) && typeof filteredValues[0] === "boolean" ? filteredValues[0] : undefined,
            };
          }
        }

        // Hanya tambahkan some condition jika ada isi
        if (Object.keys(someCondition).length > 0) {
          newCondition[key] = { some: someCondition };
        }
      }

      // --- One-to-One
      else if (isOneToOne && typeof value === "object" && !Array.isArray(value) && value !== null) {
        const directCondition = {};

        for (const relKey in value) {
          const relValues = value[relKey];

          // Skip jika relValues adalah array kosong, string kosong, atau array yang hanya berisi string kosong
          if (
            (Array.isArray(relValues) && (relValues.length === 0 || (relValues.length === 1 && relValues[0] === ""))) ||
            relValues === ""
          ) {
            continue;
          }

          if (Array.isArray(relValues) && relValues.includes("null")) {
            const nonNull = relValues.filter((v) => v !== "null" && v !== "");
            directCondition[relKey] = {
              OR: [
                ...(nonNull.length > 0
                  ? [
                      {
                        in: typeof nonNull[0] === "boolean" ? undefined : nonNull,
                        equals: typeof nonNull[0] === "boolean" ? nonNull[0] : undefined,
                      },
                    ]
                  : []),
                { equals: null },
              ],
            };
          } else {
            // Filter out empty strings from array
            const filteredValues = Array.isArray(relValues) ? relValues.filter((v) => v !== "") : relValues;
            if (Array.isArray(filteredValues) && filteredValues.length === 0) continue;

            directCondition[relKey] = {
              in: Array.isArray(filteredValues) && typeof filteredValues[0] === "boolean" ? undefined : filteredValues,
              equals:
                Array.isArray(filteredValues) && typeof filteredValues[0] === "boolean" ? filteredValues[0] : undefined,
            };
          }
        }

        // Hanya tambahkan direct condition jika ada isi
        if (Object.keys(directCondition).length > 0) {
          newCondition[key] = directCondition;
        }
      }

      // --- Non-relation with "null"
      else if (Array.isArray(value) && value.includes("null")) {
        const nonNullValues = value.filter((v) => v !== "null" && v !== "");

        newCondition.OR = [
          ...(nonNullValues.length > 0
            ? [
                {
                  [key]: {
                    in: typeof nonNullValues[0] === "boolean" ? undefined : nonNullValues,
                    equals: typeof nonNullValues[0] === "boolean" ? nonNullValues[0] : undefined,
                  },
                },
              ]
            : []),
          { [key]: { equals: null } },
        ];
      }

      // --- Normal non-relational array
      else if (Array.isArray(value)) {
        // Filter out empty strings from array
        const filteredValues = value.filter((v) => v !== "");
        if (filteredValues.length === 0) continue;

        newCondition[key] = {
          in: typeof filteredValues[0] === "boolean" ? undefined : filteredValues,
          equals: typeof filteredValues[0] === "boolean" ? filteredValues[0] : undefined,
        };
      }

      // --- Scalar
      else if (value !== "") {
        newCondition[key] = value;
      }
    }

    return newCondition;
  });

  // Filter out empty conditions
  const filteredColumn = newColumn.filter((condition) => Object.keys(condition).length > 0);

  if (filteredColumn.length === 0) return false;

  orConditions.OR = filteredColumn;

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
