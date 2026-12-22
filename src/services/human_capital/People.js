import TableConfig from "../../config/TableConfig";
import { HelperDeleteFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { FindFilesPeople, menuPeople } from "../../helper/HelperPeople";
import { InsertPeopleDevices } from "../../helper/HelperPeopleDevices";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import {
  ComparePassword,
  GenerateDate,
  GenerateMd5,
  generatePricetagCode,
  GenerateString,
  GenerateUniqueCode,
  HashPassword,
} from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { SignJwt } from "../../libs/jwt";
import { validateEntity } from "../../libs/ValidityEntity";
import MenuModel from "../../models/MenuModel";
import PeopleDevicesModel from "../../models/PeopleDevicesModel";
import PeopleModel from "../../models/PeopleModel";
import UserPermissionModel from "../../models/UserPermissionModel";
import { ServiceContact } from "../Contact";
import { FileHandler } from "../File";
import { ServicesFiles } from "../Files";
import { HandleLog } from "../Log";
import { ServicesPeopleDevices } from "../PeopleDevices";

const model = PeopleModel;
const config = TableConfig["people"];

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
  people_devices = [];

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
  async processData(data, menu = true) {
    if (data) {
      data.departement_name = data.departement ? data.departement.name : null;
      delete data.departement;

      data.position_name = data.position ? data.position.name : null;
      delete data.position;

      if (menu) await menuPeople(data);

      return data;
    }
    return false;
  }

  async getAll() {
    const data = await model.findMany({
      include: config.includes,
    });

    for (const element of data) {
      await FindFilesPeople(element);

      this.processData(element);
    }

    return data;
  }

  async getGid() {
    let where;

    if (this.phone) {
      // hapus tanda +
      const cleanedPhone = this.phone.replace(/\+/g, "");

      // ambil 5 digit terakhir
      const last5 = cleanedPhone.slice(-6);

      where = {
        phone: {
          endsWith: last5,
        },
      };
    } else if (this.gid) {
      where = { gid: +this.gid };
    } else if (this.unique_id) {
      where = { unique_id: this.unique_id };
    } else {
      return false;
    }

    const existingData = await model.findFirst({
      where,
      include: config.includes,
    });

    if (!existingData) {
      return false;
    }

    await FindFilesPeople(existingData);

    return this.processData(existingData, false);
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

    let { photo, contacts, people_devices, ...dataWithoutPhoto } = this;

    if (!existingData) {
      if (dataWithoutPhoto.departement_id) {
        const findDepartemen = await validateEntity(tx, "departements", dataWithoutPhoto.departement_id, "departement");
      }

      if (dataWithoutPhoto.position_id) {
        const findPosition = await validateEntity(tx, "positions", dataWithoutPhoto.position_id, "position");
      }
    }

    let DataJwt = {
      unique_id: existingData.unique_id ?? null,
      unique_code: existingData.unique_code ?? null,
      gid: existingData.gid ?? null,
      photo: existingData.photo ?? null,
    };

    if (people_devices && people_devices.length > 0) {
      DataJwt = {
        ...DataJwt,
        platform: people_devices[0].platform,
        fcm_token: people_devices[0].fcm_token,
        identifier: people_devices[0].identifier,
      };
    }

    dataWithoutPhoto.type = dataWithoutPhoto.type ?? "basic";
    var type = dataWithoutPhoto.type ?? "basic";

    // ambil field apa saja yang dikirim
    const keys = Object.keys(dataWithoutPhoto);

    // kombinasi valid:
    // 1. gid + type
    const hasGidAndType = keys.length === 2 && !!dataWithoutPhoto.gid && !!dataWithoutPhoto.type;

    // 2. phone + type
    const hasPhoneAndType = keys.length === 2 && !!dataWithoutPhoto.phone && !!dataWithoutPhoto.type;

    // jika TIDAK memenuhi kombinasi valid → langsung reject
    if (hasGidAndType && hasPhoneAndType) {
      // kombinasi valid tapi existingData tidak ditemukan → gagal
      if (!existingData) {
        return {
          status: 404,
          success: false,
          message: "user not found",
        };
      }

      // kombinasi valid + existingData ada → sukses
      const token = await SignJwt({ app: "trums", user: DataJwt, type: dataWithoutPhoto.type ?? "basic" });

      await InsertPeopleDevices(tx, people_devices, existingData.unique_id, token.token);

      return {
        success: true,
        message: existingData,
        token,
      };
    }

    delete dataWithoutPhoto.type;

    dataWithoutPhoto.version = +newVersion;

    if (!this.unique_code && !existingData.unique_code) {
      const Ucode = await generatePricetagCode(tx.people, `PEOPLE/TMP`.toUpperCase());
      dataWithoutPhoto.unique_code = Ucode;
    }

    if (this.password) {
      this.password = await HashPassword(this.password);
    }

    if (dataWithoutPhoto.gid) {
      dataWithoutPhoto.gid = +dataWithoutPhoto.gid;
    }
    let whereCondition;

    if (dataWithoutPhoto.unique_id || existingData.unique_id) {
      // Prioritas 1
      whereCondition = { unique_id: dataWithoutPhoto.unique_id ?? existingData.unique_id };
    } else if (dataWithoutPhoto.gid) {
      // Prioritas 2
      whereCondition = { gid: dataWithoutPhoto.gid };
    } else if (dataWithoutPhoto.phone) {
      // Prioritas 3 (opsi paling terakhir)
      whereCondition = { phone: dataWithoutPhoto.phone };
    } else {
      // fallback kalau semuanya tidak ada
      whereCondition = {};
    }

    let uploadedFileId = null;
    try {
      // Upload file jika ada
      if (photo) {
        for (const e of photo) {
          if (e.type === null) {
            const previousData = await this.getGid();

            const fileHandler = new FileHandler({ file: e, createdBy: previousData.unique_id });

            // Upload file baru
            const newFile = await fileHandler.upload(tx, "people");
            uploadedFileId = newFile; // simpan untuk rollback jika gagal

            // Hapus file lama
            await fileHandler.deletePreviousFile(tx, previousData);

            dataWithoutPhoto.file_id = newFile.unique_id;
            this.file_id = newFile.unique_id;
          }
        }

        // delete this.photo;
      }

      if (!existingData.unique_id && !dataWithoutPhoto.unique_id) {
        dataWithoutPhoto.unique_id = await GenerateString();
      }

      if (Object.keys(whereCondition).length === 0) {
        whereCondition = {
          unique_id: dataWithoutPhoto.unique_id,
        };
      }

      if (dataWithoutPhoto.phone && dataWithoutPhoto.unique_id && existingData) {
        if (dataWithoutPhoto.unique_id !== existingData.unique_id) {
          // hapus tanda +
          const cleanedPhone = dataWithoutPhoto.phone.replace(/\+/g, "");

          // ambil 5 digit terakhir
          const last5 = cleanedPhone.slice(-6);

          const cekPhone = await tx.people.findFirst({
            where: {
              phone: {
                endsWith: last5,
              },
            },
          });

          if (cekPhone) {
            throw new Error("phone sudah terdaftar");
          }
        }
      }

      // Upsert people
      const result = await tx.people.upsert({
        where: whereCondition,
        update: { ...dataWithoutPhoto, updated_at: generateDate, created_by: undefined },
        create: {
          ...dataWithoutPhoto,
          created_at: generateDate,
          updated_at: generateDate,
          join_date: generateDate,
        },
        include: config.includes,
      });

      // photo ttd
      if (photo) {
        for (const e of photo) {
          if (e.type !== null) {
            const createFiles = await HelperInsertFiles(tx, [e], result, "people", e.type);
          }
        }
      }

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
        dataLog: dataWithoutPhoto,
        reference: "people",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        version: +newVersion,
      };

      const logResult = await new HandleLog(peopleLog).create(tx.logs);

      if (!logResult.success) throw new Error(logResult.message);

      const finalResult = await this.processData(result);

      DataJwt.unique_id = result.unique_id;
      DataJwt.unique_code = result.unique_code ?? null;

      const token = await SignJwt({ app: "trums", user: DataJwt, type });

      await InsertPeopleDevices(tx, people_devices, result.unique_id, token.token);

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

      return {
        success: false,
        message: error.message,
        status: 500,
      };
    }
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async logout() {
    const generateDate = await GenerateDate();

    const findDevices = await PeopleDevicesModel.findFirst({
      where: {
        access_token: this.access_token,
      },
    });

    if (findDevices) {
      const update = await PeopleDevicesModel.update({
        where: {
          unique_id: findDevices.unique_id,
        },
        data: {
          is_active: false,
          access_token: null,
          last_active: generateDate,
        },
      });
    }

    return {
      success: true,
      message: "berhasil logout",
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

    const DeleteFiles = await HelperDeleteFiles("people", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
