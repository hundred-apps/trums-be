const cleanObject = (obj) => {
  const cleaned = {};

  for (const [key, value] of Object.entries(obj)) {
    if (!["", "null", " "].includes(value)) {
      cleaned[key] = value;
    }
  }

  return cleaned;
};

export default cleanObject;
