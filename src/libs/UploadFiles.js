import { DeleteFiles } from "./DeleteFiles";
import LoadEnv from "./LoadEnv";
const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");

LoadEnv();

export const uploadFiles = async (files) => {
  const formData = new FormData();

  for (const element of files) {
    formData.append("files", fs.createReadStream(element.path), element.originalname);
  }

  try {
    const response = await axios.post(`${process.env.SERVER_FILES}/files-create`, formData, {
      headers: {
        ...formData.getHeaders(),
      },
    });

    // Hapus file setelah sukses upload
    for (const element of files) {
      await DeleteFiles(element.filename);
    }

    return { success: true, data: response.data };
  } catch (error) {
    await DeleteFiles(element.filename);
    return { success: false, error: error.message };
  }
};
