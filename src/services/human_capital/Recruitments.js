import { GenerateDate, GenerateMd5 } from "../../libs/HandleGenerate";
import ps from "../../models/PrismaModel";
import RecruitmentsModel from "../../models/RecruitmentsModel";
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
  files = [];

  constructor(data) {
    if (data !== null) {
      this.#set(data);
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
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    let unique_id;
    const { files, ...dataWithoutFiles } = this;

    if (this.unique_id) {
      unique_id = this.unique_id;
    } else {
      const generateId = await GenerateMd5(`${this.unique_code}`);
      unique_id = generateId;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // insert recuirtment
      const result = await tx.recruitments.upsert({
        where: {
          unique_id: unique_id,
        },
        update: {
          ...dataWithoutFiles,
          updated_at: generateDate,
        },
        create: {
          ...dataWithoutFiles,
          unique_id: unique_id,
          created_at: generateDate,
          updated_at: generateDate,
          application_date: generateDate,
        },
      });

      // file resume
      if (files) {
        const fileCatalog = await this.#handleFile(files, result.unique_id, tx.file_catalogues);

        if (!fileCatalog.success) throw new Error(fileCatalog.message);
      }

      const dataLog = {
        reference: "recuirtments",
        reference_id: result.unique_id,
        dataLog: this,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
      };

      const Loghandle = new HandleLog(dataLog);

      const insertLog = await Loghandle.create(tx.logs);

      if (!insertLog.success) {
        throw new Error(insertLog.message);
      }
    });

    return {
      success: true,
      message: upsert,
    };
  }

  async #handleFile(files, catalogueId, prisma) {
    const fileCatalogue = await Promise.all(
      files.map(async (file) => {
        const timestamp = await GenerateDate();
        const generateName = await GenerateMd5(`${file.originalname.split(".")[0]}-${timestamp}`);
        return {
          catalogue_id: catalogueId,
          filename: `${generateName}.${file.originalname.split(".")[1]}`,
          mime_type: file.mimetype,
          image_path: "files",
          created_at: timestamp,
        };
      })
    );

    const create = await prisma.createMany({ data: fileCatalogue });

    return create ? { success: true, message: "berhasil" } : { success: false, message: create };
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async detele() {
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

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
