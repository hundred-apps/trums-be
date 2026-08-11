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

export const GenerateString = async () => crypto.randomBytes(16).toString("hex");

export const HashPassword = (pass) => {
  return bcryptjs.hashSync(pass, salt);
};

export const ComparePassword = (pass, dbPass) => {
  return bcryptjs.compareSync(pass, dbPass);
};

const random8Digit = () => Math.floor(10000000 + Math.random() * 90000000);

const randomCode = (len = 8) =>
  Math.random()
    .toString(36)
    .substring(2, 2 + len)
    .toUpperCase();

export const GenerateUniqueCode = async (tag) => `${tag}-${randomCode()}`;

export const generatePricetagCode = async (model, reference = "QUO") => {
  const now = new Date();

  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = now.getFullYear();

  // Search berdasarkan tahun saja
  const searchPrefix = `${reference}/${year}/`;

  // Format kode tetap menggunakan bulan
  const prefix = `${reference}/${year}/${month}/`;

  const lastData = await model.findFirst({
    where: {
      unique_code: {
        startsWith: searchPrefix,
      },
    },
    orderBy: {
      unique_code: "desc",
    },
  });

  let nextNumber = 1;

  if (lastData?.unique_code) {
    const lastNumber = parseInt(lastData.unique_code.split("/").pop(), 10);

    nextNumber = lastNumber + 1;
  }

  return `${prefix}${String(nextNumber).padStart(4, "0")}`;
};

export const generateAccountRoleCode = async (tx) => {
  const last = await tx.account_roles.findFirst({
    orderBy: { unique_code: "desc" },
  });
  const next = last ? parseInt(last.unique_code, 10) + 1 : 1;
  return String(next).padStart(3, "0");
};
