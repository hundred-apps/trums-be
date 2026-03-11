const cleanObject = (data) => {
  if (Array.isArray(data)) {
    return data.map((item) => cleanObject(item));
  }

  if (data !== null && typeof data === "object") {
    const cleaned = {};

    for (const [key, value] of Object.entries(data)) {
      const cleanedValue = cleanObject(value);

      if (
        cleanedValue !== "" &&
        cleanedValue !== "null" &&
        cleanedValue !== "undefined" &&
        cleanedValue !== null &&
        cleanedValue !== undefined
      ) {
        cleaned[key] = cleanedValue;
      }
    }

    return cleaned;
  }

  if (typeof data === "string") {
    return data.trim();
  }

  return data;
};

export default cleanObject;
