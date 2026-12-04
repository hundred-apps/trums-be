import multer from "multer";
import path from "path";
import { GenerateString } from "./HandleGenerate";
import fs from "fs";

// Path ke folder public/files
export const uploadDir = path.join(__dirname, `../../public/files`);

// Fungsi untuk memastikan folder ada, jika tidak akan dibuat
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: async (req, file, cb) => {
    const generateName = await GenerateString();
    const ext = path.extname(file.originalname) || ""; // ambil .jpeg, .xlsx, dst

    // Optional: bersihkan nama file asli (tanpa karakter aneh)
    const cleanOriginal = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 30); // maksimal 30 karakter

    // contoh hasil: abc123_false_120363318345844862.jpeg
    cb(null, `${generateName}${ext}`);
  },
});

const UploadFile = multer({
  storage: uploadStorage,
  // fileFilter: (req, file, cb) => {
  //   var ext = file.mimetype;
  //   if (ext == "image/png" || ext == "image/jpg" || ext == "image/jpeg") {
  //     cb(null, true);
  //   } else {
  //     cb(null, false);
  //     return cb(new Error("Only .png, .jpg and .jpeg format allowed!"));
  //   }
  // }
});

export default UploadFile;
