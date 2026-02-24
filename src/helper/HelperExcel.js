import fs from "fs";
import path from "path";
import axios from "axios";
import { GenerateString } from "../libs/HandleGenerate";

const UPLOAD_DIR = path.join(__dirname, "../../public/files");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export const handleImage = async (gambar) => {
  if (!gambar) return null;

  const fileName = (await GenerateString()) + ".jpg";
  const filePath = path.join(UPLOAD_DIR, fileName);

  // ✅ Jika berupa URL
  if (typeof gambar === "string" && gambar.startsWith("http")) {
    const response = await axios({
      url: gambar,
      method: "GET",
      responseType: "arraybuffer",
    });

    fs.writeFileSync(filePath, response.data);
    return fileName;
  }

  // ✅ Jika berupa base64
  if (typeof gambar === "string") {
    const base64Data = gambar.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");
    fs.writeFileSync(filePath, buffer);
    return fileName;
  }

  return null;
};
