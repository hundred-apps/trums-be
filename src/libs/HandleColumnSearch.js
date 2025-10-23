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
  if (value === "null") return null;
  if (value === "") return null;
  return value;
};

const buildCondition = (key, value, isRelation = false) => {
  value = processValue(value);
  if (value === null) return null;

  if (Array.isArray(value)) {
    // Process all values and filter out empty strings and whitespace
    const processed = value
      .filter((v) => {
        // Filter string kosong, whitespace, dan nilai falsy kecuali boolean false
        if (typeof v === "string") {
          return v.trim() !== ""; // 👈 Pakai trim() untuk deteksi whitespace
        }
        return v !== null && v !== undefined;
      })
      .map((v) => {
        // 👇 Trim string values sebelum process
        if (typeof v === "string") {
          v = v.trim();
        }
        return processValue(v);
      });

    const hasNull = processed.includes(null) || value.includes("null");
    const nonNullValues = processed.filter((v) => v !== null);

    // If only empty values, return null
    if (processed.length === 0) return null;

    // Case 1: Only null values (including "null" or actual null)
    if (nonNullValues.length === 0 && hasNull) {
      return { [key]: { equals: null } };
    }

    // Case 2: Mixed null and non-null values
    if (hasNull && nonNullValues.length > 0) {
      const conditions = [];

      // Add null condition
      conditions.push({ [key]: { equals: null } });

      // Add non-null conditions
      if (typeof nonNullValues[0] === "boolean") {
        const uniqueBooleans = [...new Set(nonNullValues)];
        conditions.push(...uniqueBooleans.map((bool) => ({ [key]: { equals: bool } })));
      } else {
        conditions.push({ [key]: { in: nonNullValues } });
      }

      return { OR: conditions };
    }

    // Case 3: Only non-null values
    if (typeof nonNullValues[0] === "boolean") {
      const uniqueBooleans = [...new Set(nonNullValues)];
      if (uniqueBooleans.length > 1) {
        return {
          OR: uniqueBooleans.map((bool) => ({ [key]: { equals: bool } })),
        };
      }
      return { [key]: { equals: nonNullValues[0] } };
    }

    return { [key]: { in: nonNullValues } };
  }

  return isRelation ? value : { [key]: { equals: value } };
};

export const handleColumn2 = (column, oneToMany = [], oneToOne = []) => {
  if (!Array.isArray(column) || column.length === 0) return false;

  const orConditions = [];

  for (const condition of column) {
    const newCondition = {};

    for (const key in condition) {
      const value = condition[key];

      // case 1: kolom langsung
      if (Array.isArray(value) || typeof value !== "object" || value === null) {
        const conditionResult = buildCondition(key, value, false, oneToMany, oneToOne);
        if (conditionResult) {
          Object.assign(newCondition, conditionResult);
        }
      }

      // case 2: relasi (object)
      else if (typeof value === "object") {
        const relationConditions = {};

        for (const relKey in value) {
          const relValue = value[relKey];

          if (typeof relValue === "object" && !Array.isArray(relValue)) {
            // rekursif untuk nested relasi
            const nested = handleColumn2([{ [relKey]: relValue }], oneToMany, oneToOne);
            if (nested && nested.length > 0) {
              relationConditions[relKey] = nested[0][relKey];
            }
          } else {
            const conditionResult = buildCondition(relKey, relValue, true, oneToMany, oneToOne);
            if (conditionResult && conditionResult[relKey]) {
              relationConditions[relKey] = conditionResult[relKey];
            }
          }
        }

        if (Object.keys(relationConditions).length > 0) {
          // 👇 kalau key = pricetag_condition selalu pakai some
          if (key === "pricetag_condition") {
            newCondition[key] = { some: relationConditions };
          } else {
            // fallback normal: oneToMany / oneToOne
            if (oneToMany.includes(key)) {
              newCondition[key] = { some: relationConditions };
            } else {
              newCondition[key] = relationConditions;
            }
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

// export const handleColumn2 = (column) => {
//   if (!Array.isArray(column) || column.length === 0) return false;

//   const orConditions = [];

//   for (const condition of column) {
//     const newCondition = {};

//     for (const key in condition) {
//       const value = condition[key];

//       // case 1: kolom langsung (value array)
//       if (Array.isArray(value)) {
//         if (value.length === 0 || value.every((item) => item === "")) return false;
//         newCondition[key] = { in: value };
//       }

//       // case 2: relasi (value object)
//       else if (typeof value === "object" && value !== null) {
//         const relationConditions = {};

//         for (const relKey in value) {
//           const relValue = value[relKey];

//           if (Array.isArray(relValue)) {
//             if (relValue.length === 0 || relValue.every((item) => item === "")) return false;
//             relationConditions[relKey] = { in: relValue };
//           } else if (relValue !== undefined && relValue !== null && relValue !== "") {
//             relationConditions[relKey] = { equals: relValue };
//           }
//         }

//         if (Object.keys(relationConditions).length > 0) {
//           newCondition[key] = relationConditions;
//         }
//       }
//     }

//     if (Object.keys(newCondition).length > 0) {
//       orConditions.push(newCondition);
//     }
//   }

//   return orConditions.length > 0 ? orConditions : false;
// };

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
