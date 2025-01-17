export const convertToKeyValueArray = (data) => {
  return Object.entries(data)
    .filter(([_, value]) => value !== null) // Filter out entries with null values
    .flatMap(([key, value]) => {
      if (Array.isArray(value) && key === "files") {
        // Jika value adalah array dan key adalah 'files', buat entri terpisah untuk setiap elemen
        return value.map((item) => ({
          key: key,
          value: item.files, // Ambil langsung nilai item dari array
        }));
      }
      return { key: key, value: value }; // Jika bukan array, tetap buat entri seperti biasa
    });
};
