import { HelperDeleteFiles } from "../../helper/HelperFiles";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { withTransaction } from "../../models/PrismaModel";
import RecruitmentsModel from "../../models/RecruitmentsModel";
import { FileHandler } from "../File";
import { HandleLog } from "../Log";

const model = RecruitmentsModel;

export class ServiceRecuirtments {
  unique_id = "";
  unique_code = "";
  application_date = 0;
  fullname = "";
  phone = "";
  email = "";
  resume = "";
  status = "";
  created_by = "";
  file = {};

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key]; // Hapus properti yang tidak ada di data
      }
    });

    Object.assign(this, data); // Salin properti dari data ke instance
  }

  async get() {
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        file: true,
      },
    });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        file: true,
      },
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { file, ...dataWithoutFile } = this;
    dataWithoutFile.version = +newVersion;

    if (!dataWithoutFile.unique_id) {
      const uid = await GenerateString();
      dataWithoutFile.unique_id = uid;
    }

    let uploadedFileId = null;

    const upsert = await withTransaction(transaction, async (tx) => {
      try {
        if (!dataWithoutFile.unique_code && !existingData.unique_code) {
          const Ucode = await generatePricetagCode(tx.recruitments, `REC/TMP`.toUpperCase());
          dataWithoutFile.unique_code = Ucode;
        }
        // Insert or update recruitment
        const result = await tx.recruitments.upsert({
          where: { unique_id: this.unique_id },
          update: {
            ...dataWithoutFile,
            updated_at: generateDate,
            created_by: undefined,
          },
          create: {
            ...dataWithoutFile,
            unique_id: this.unique_id,
            created_at: generateDate,
            updated_at: generateDate,
            application_date: generateDate,
          },
          include: {
            file: true,
          },
        });

        // Handle file operations
        if (file) {
          const previousData = await this.get();

          const fileHandler = new FileHandler({ file, createdBy: this.unique_id });

          // Upload new file
          const newFile = await fileHandler.upload(tx, "recruitments");
          uploadedFileId = previousData.file || false;

          // Delete previous file
          await fileHandler.deletePreviousFile(tx, previousData);

          dataWithoutFile.file_id = newFile.unique_id;
        }

        const dataLog = {
          reference: "recuirtments",
          reference_id: result.unique_id,
          dataLog: dataWithoutFile,
          action: existingData ? "update" : "add",
          created_by: this.created_by,
          version: +newVersion,
        };

        const logHandler = new HandleLog(dataLog);
        const insertLog = await logHandler.create(tx.logs);

        if (!insertLog.success) {
          throw new Error(insertLog.message);
        }

        return result;
      } catch (error) {
        if (uploadedFileId) {
          await DeleteFiles(uploadedFileId.filename);
        }
        throw error;
      }
    });

    return {
      success: true,
      message: upsert,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async delete() {
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "data tidak ditemukan",
      };
    }

    const hapus = await model.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    const DeleteFiles = await HelperDeleteFiles("recruitments", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
