const BLOCKED_FIELDS = ["source"];

export const BlockColumnSearch = (columns, blockedFields = BLOCKED_FIELDS) => {
  return columns.map((col) => {
    const newCol = {};

    for (const [key, value] of Object.entries(col)) {
      if (blockedFields.includes(key)) continue; // <- tambahan ini

      if (value && typeof value === "object" && !Array.isArray(value)) {
        const nestedResult = {};
        for (const [nestedKey, nestedValue] of Object.entries(value)) {
          if (blockedFields.includes(nestedKey)) continue;
          nestedResult[nestedKey] = nestedValue;
        }
        if (Object.keys(nestedResult).length > 0) {
          newCol[key] = nestedResult;
        }
      } else {
        newCol[key] = value;
      }
    }

    console.log("NEW ", newCol);
    return newCol;
  });
};
