const cleanObject = (data) => {
  if (Array.isArray(data)) {
    return data.map((item) => cleanObject(item));
  }

  if (data !== null && typeof data === "object") {
    const cleaned = {};

    for (const [key, value] of Object.entries(data)) {
      let cleanedValue = cleanObject(value);

      // jika value "deleted" ubah menjadi null
      if (cleanedValue === "deleted") {
        cleaned[key] = null;
        continue;
      }

      if (
        cleanedValue === "" ||
        cleanedValue === "null" ||
        cleanedValue === "undefined" ||
        cleanedValue === null ||
        cleanedValue === undefined
      ) {
        cleaned[key] = null;
      } else {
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
