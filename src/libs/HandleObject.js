export const convertToKeyValueArray = (data) => {
  return Object.entries(data)
    .filter(([_, value]) => value !== null) // Filter out entries with null values
    .map(([key, value]) => ({
      key: key,
      value: value,
    }));
};
