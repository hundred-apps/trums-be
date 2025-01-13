import multer from "multer";
import path from "path";
import { GenerateDate, GenerateMd5 } from "./HandleGenerate";
import fs from "fs";

// Path ke folder public/files
const uploadDir = path.join(__dirname, `../../public/files`);

// Fungsi untuk memastikan folder ada, jika tidak akan dibuat
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: async (req, file, cb) => {
    const timestamp = await GenerateDate();
    const generateName = await GenerateMd5(`${file.originalname.split(".")[0]}-${timestamp}`);
    cb(null, `${generateName}.${file.originalname.split(".")[1]}`);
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
