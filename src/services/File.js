import { DeleteFiles } from "../libs/DeleteFiles";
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

  async upload(tx) {
    if (!this.file) return null;

    // Insert file record
    const insertFile = await tx.files.create({ data: this.file });

    const photoLog = {
      dataLog: this.file,
      reference: "files",
      reference_id: insertFile.unique_id,
      action: "add",
      created_by: this.createdBy,
      version: 1,
    };

    const logHandler = new HandleLog(photoLog);
    const insertLog = await logHandler.create(tx.logs);

    if (!insertLog.success) throw new Error(insertLog.message);

    return insertFile;
  }

  async deletePreviousFile(tx, previousFile) {
    if (!previousFile?.file_id) return;

    const find = await this.get(tx, previousFile.file_id);

    if (!find) {
      return false;
    }

    const deleteImage = await tx.files.delete({
      where: { unique_id: previousFile.file_id },
    });

    if (!deleteImage) throw new Error("Error deleting files");

    const file = (await previousFile.file) ? previousFile.file : previousFile.photo;

    await DeleteFiles(file.filename);
  }
}
