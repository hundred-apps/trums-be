import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import {
  ComparePassword,
  GenerateDate,
  GenerateMd5,
  GenerateUniqueCode,
  HashPassword,
} from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { SignJwt } from "../../libs/jwt";
import PeopleModel from "../../models/PeopleModel";
import { ServiceContact } from "../Contact";
import { FileHandler } from "../File";
import { HandleLog } from "../Log";

const model = PeopleModel;

export class ServicesPeople {
  unique_id = "";
  unique_code = "";
  name = "";
  email = "";
  phone = "";
  password = "";
  gender = "";
  departement_id = "";
  postion_id = 0;
  gid = 0;
  photo = {};
  contacts = [];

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

  // Fungsi untuk mengolah data setelah ditemukan
  async processData(data) {
    if (data) {
      data.departement_name = data.departement ? data.departement.name : null;
      delete data.departement;

      data.position_name = data.position ? data.position.name : null;
      delete data.position;

      return data;
    }
    return false;
  }

  async getAll() {
    const data = await model.findMany({
      include: {
        parent_people: true,
        departement: true,
        position: true,
        photo: true,
        user_permissions: {
          include: {
            permission: {
              include: {
                menu: {
                  include: {
                    parent: true,
                  },
                },
              },
            },
          },
        },
        contacts: true,
        address: true,
      },
    });

    for (const element of data) {
      this.processData(element);
    }

    return data;
  }

  async getGid() {
    let where;

    if (this.gid) {
      where = { gid: +this.gid };
    } else if (this.unique_id) {
      where = { unique_id: this.unique_id };
    } else {
      return false;
    }

    const existingData = await model.findUnique({
      where: where,
      include: {
        contacts: true,
        departement: true,
        // parent_people: true,
        position: true,
        photo: true,
        user_permissions: {
          include: {
            permission: {
              include: {
                menu: {
                  include: {
                    parent: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!existingData) {
      return false;
    }

    return this.processData(existingData);
  }

  // people menu
  async getMenu() {
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      select: {
        user_permissions: {
          include: {
            permission: {
              include: {
                menu: {
                  include: {
                    parent: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    return existingData;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.getGid();
    const newVersion = await HandleVersion(existingData);

    let { photo, contacts, ...dataWithoutPhoto } = this;

    // handle hanya gid
    if (Object.keys(this).length === 1 && this.gid && existingData) {
      const token = await SignJwt({ app: "trums", user: existingData });
      return {
        success: true,
        message: existingData,
        token,
      };
    }

    dataWithoutPhoto.version = +newVersion;

    if (!dataWithoutPhoto.unique_id && !existingData.unique_id) {
      dataWithoutPhoto.unique_id = await GenerateMd5(`${this.gid}`);
    }

    if (!this.unique_code && !existingData.unique_code) {
      const uCode = await GenerateUniqueCode("PEOPLE");
      dataWithoutPhoto.unique_code = uCode;
    }

    if (this.password) {
      this.password = await HashPassword(this.password);
    }

    if (dataWithoutPhoto.gid) {
      dataWithoutPhoto.gid = +dataWithoutPhoto.gid;
    }

    let whereCondition = dataWithoutPhoto.gid
      ? { gid: dataWithoutPhoto.gid }
      : { unique_id: dataWithoutPhoto.unique_id };

    let uploadedFileId = null;
    try {
      // Upload file jika ada
      if (photo) {
        const previousData = await this.getGid();
        const fileHandler = new FileHandler({ file: photo });

        // Upload file baru
        const newFile = await fileHandler.upload(tx);
        uploadedFileId = newFile; // simpan untuk rollback jika gagal

        // Hapus file lama
        await fileHandler.deletePreviousFile(tx, previousData);

        dataWithoutPhoto.file_id = newFile.unique_id;
        this.file_id = newFile.unique_id;
        delete this.photo;
      }

      // Upsert people
      const result = await tx.people.upsert({
        where: whereCondition,
        update: { ...dataWithoutPhoto, updated_at: generateDate },
        create: {
          ...dataWithoutPhoto,
          created_at: generateDate,
          updated_at: generateDate,
          join_date: generateDate,
        },
        include: {
          photo: true,
          contacts: true,
          departement: { select: { name: true } },
          position: { select: { name: true } },
        },
      });

      // handle contact
      if (contacts) {
        for (const element of contacts) {
          const data = {
            unique_id: element,
            internal_id: result.unique_id,
          };

          const contactService = new ServiceContact(data);
          const found = await contactService.get();
          if (!found) throw new Error("contact tidak ditemukan");

          const inserted = await contactService.upsert(tx);
          if (!inserted.success) throw new Error(inserted.message);
        }
      }

      // Log perubahan
      const peopleLog = {
        dataLog: this,
        reference: "people",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        version: +newVersion,
      };

      const logResult = await new HandleLog(peopleLog).create(tx.logs);
      if (!logResult.success) throw new Error(logResult.message);

      const finalResult = await this.processData(result);
      const token = await SignJwt({ app: "trums", user: finalResult });

      return {
        success: true,
        message: finalResult,
        token,
      };
    } catch (error) {
      // Jika file sudah diupload dan terjadi error, hapus file
      if (uploadedFileId) {
        await DeleteFiles(uploadedFileId.filename);
      }

      throw new Error(`people error : `, error);
    }
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async login() {
    const existingData = await this.getGid();

    if (!existingData) {
      return {
        success: false,
        message: "user tidak ditemukan",
      };
    }

    const cekPassword = await ComparePassword(this.password, existingData.password);

    if (!cekPassword) {
      return {
        success: false,
        message: "password salah",
      };
    }

    const token = await SignJwt({
      app: "trums",
      user: existingData,
    });
    return {
      success: true,
      message: "berhasil",
      token: token,
    };
  }

  async delete() {
    const find = await this.getGid();

    if (!find) {
      return {
        success: false,
        message: "user tidak ditemukan",
      };
    }

    const hapus = await model.delete({
      where: {
        unique_id: find.unique_id,
      },
      include: {
        photo: true,
      },
    });

    if (hapus.photo) {
      await DeleteFiles(hapus.photo.filename);
    }

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
