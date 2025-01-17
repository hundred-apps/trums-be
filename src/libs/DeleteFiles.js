import fs from "fs";
import path from "path";

export const DeleteFiles = async (filename) => {
  if (fs.existsSync(path.join(__dirname, `../../public/files/${filename}`))) {
    fs.unlinkSync(path.join(__dirname, `../../public/files/${filename}`));
  }
};

export const DeleteFilesFolder = async (folder, filename) => {
  if (fs.existsSync(path.join(__dirname, `../../public/${folder}/${filename}`))) {
    fs.unlinkSync(path.join(__dirname, `../../public/${folder}/${filename}`));
  }
};
