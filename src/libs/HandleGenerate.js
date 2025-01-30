import md5 from "md5";
import bcryptjs from "bcryptjs";
import crypto from "crypto";

const salt = bcryptjs.genSaltSync(10);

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

export const GenerateMd5 = async (data) => {
  return md5(data);
};

export const GenerateString = async () => {
  const randomString = crypto.randomBytes(16).toString("hex"); // String acak
  return crypto.createHash("md5").update(randomString).digest("hex"); // Hash MD5
};

export const HashPassword = (pass) => {
  return bcryptjs.hashSync(pass, salt);
};

export const ComparePassword = (pass, dbPass) => {
  return bcryptjs.compareSync(pass, dbPass);
};

export const GenerateUniqueCode = async (tag) => {
  const randomNumber = Math.floor(10000 + Math.random() * 90000); // 4 digit angka acak
  return `${tag} ${randomNumber}`;
};
