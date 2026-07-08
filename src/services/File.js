import { DeleteFiles } from "../libs/DeleteFiles";
import { ServicesFiles } from "./Files";
import { HandleLog } from "./Log";

export class FileHandler {
  constructor({ file, createdBy }) {
    this.file = file;
    this.createdBy = createdBy;
  }

  async get(tx, unique_id) {
    const find = await tx.files.findUnique({
      where: { unique_id: unique_id },
    });

    return find;
  }

  async upload(tx, reference) {
    if (!this.file) return null;

    // data
    const data = {
      reference: reference,
      reference_id: this.createdBy,
      filename: this.file.filename,
      filename_original: this.file.originalname,
      mime_type: this.file.mimetype,
      image_path: "/files",
    };

    const FilesCreate = await new ServicesFiles(data).upsert(tx);

    return FilesCreate.message;
  }

  async deletePreviousFile(tx, previousFile) {
    if (!previousFile?.file_id) return;

    const find = await this.get(tx, previousFile.file_id);

    if (!find) {
      return false;
    }

    const deleteImage = await tx.files.delete({
      where: {
        unique_id: find.unique_id,
      },
    });

    if (!deleteImage) throw new Error("Error deleting files");

    const file = (await previousFile.file) ? previousFile.file : previousFile.photo;

    await DeleteFiles(file.filename);
  }
}
