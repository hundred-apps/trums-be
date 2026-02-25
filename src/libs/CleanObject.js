const cleanObject = (obj) => {
  const cleaned = {};

  for (const [key, value] of Object.entries(obj)) {
    const trimmedValue = typeof value === "string" ? value.trim() : value;

    if (
      trimmedValue !== "" &&
      trimmedValue !== "null" &&
      trimmedValue !== "undefined" &&
      trimmedValue !== null &&
      trimmedValue !== undefined
    ) {
      cleaned[key] = trimmedValue;
    }
  }

  return cleaned;
};

export default cleanObject;
