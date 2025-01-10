export const GenerateDate = async () => {
  const date = Math.floor(Date.now() / 1000);
  return date;
};

export const getSecondLargestAndAbove = (arr) => {
  // Hilangkan duplikat angka
  const uniqueVersions = [...new Set(arr)];

  // Urutkan angka secara menaik (kecil ke besar)
  uniqueVersions.sort((a, b) => a - b);

  // Ambil angka kedua paling besar
  const secondLargest = uniqueVersions[uniqueVersions.length - 2];

  // Filter angka yang lebih besar atau sama dengan angka kedua paling besar
  return uniqueVersions.filter((num) => num >= secondLargest);
};
