export const convertToKeyValueArray = (data) => {
  return Object.entries(data).map(([key, value]) => ({
    key: key,
    value: value,
  }));
};
