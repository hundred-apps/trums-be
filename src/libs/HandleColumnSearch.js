export const handleColumn = (column, oneToManyFields = []) => {
  if (!Array.isArray(column) || column.length === 0) return [];

  const [firstItem] = column;
  return Object.entries(firstItem).reduce((result, [key, values]) => {
    if (!Array.isArray(values) || values.length === 0) return result;

    const isRelation = oneToManyFields.includes(key);
    const createCondition = (condition) => (isRelation ? { [key]: { some: condition } } : condition);

    // Handle boolean array
    if (values.every((v) => typeof v === "boolean")) {
      return [
        ...result,
        createCondition({
          OR: values.map((v) => ({ equals: v })),
        }),
      ];
    }

    // Handle null values
    if (values.includes("null")) {
      const nonNullValues = values.filter((v) => v !== "null");
      return [
        ...result,
        createCondition({
          OR: [{ in: nonNullValues }, { equals: null }],
        }),
      ];
    }

    // Handle object or primitive values
    if (typeof values[0] === "object" && values[0] !== null) {
      const nestedConditions = Object.fromEntries(Object.entries(values[0]).map(([k, v]) => [k, { in: v }]));
      return [...result, createCondition(nestedConditions)];
    }

    // Default case
    return [...result, createCondition({ in: values })];
  }, []);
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
