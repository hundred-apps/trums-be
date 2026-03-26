export const HandleVersion = async (existingData) => {
  const newVersion = existingData ? existingData.version + 1 : 1;
  return +newVersion;
};
