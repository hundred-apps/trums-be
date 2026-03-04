import fs from "fs";
import path from "path";
import axios from "axios";
import { GenerateString } from "../libs/HandleGenerate";
import mime from "mime-types";

const UPLOAD_DIR = path.join(__dirname, "../../public/files");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const handleImage = async (gambar) => {
  if (!gambar) return null;

  const fileName = (await GenerateString()) + ".jpg";
  const filePath = path.join(UPLOAD_DIR, fileName);

  // =================
  // BUFFER (Excel Image)
  // =================
  if (Buffer.isBuffer(gambar)) {
    fs.writeFileSync(filePath, gambar);

    return {
      filename: fileName,
      originalname: `excel-${fileName}`,
      mimetype: "image/jpeg",
      image_path: "/files",
    };
  }

  // =================
  // URL
  // =================
  if (typeof gambar === "string" && gambar.startsWith("http")) {
    try {
      const response = await axios({
        url: gambar,
        method: "GET",
        responseType: "arraybuffer",
        validateStatus: (status) => status >= 200 && status < 300,
      });

      const contentType = response.headers["content-type"];

      // cek apakah benar image
      if (!contentType || !contentType.startsWith("image/")) {
        // console.error("URL bukan gambar. Content-Type:", contentType);

        return false;
      }

      await fs.promises.writeFile(filePath, response.data);

      return {
        filename: fileName,
        originalname: `excel-${fileName}`,
        mimetype: contentType,
        image_path: "/files",
      };
    } catch (err) {
      // console.error("Gagal download image:", err.message);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      return false;
    }
  }

  // =================
  // BASE64
  // =================
  if (typeof gambar === "string") {
    const base64Data = gambar.replace(/^data:image\/\w+;base64,/, "");

    const buffer = Buffer.from(base64Data, "base64");

    fs.writeFileSync(filePath, buffer);

    return {
      filename: fileName,
      originalname: `excel-${fileName}`,
      mimetype: "image/jpeg",
      image_path: "/files",
    };
  }

  return null;
};
