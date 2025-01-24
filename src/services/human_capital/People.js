import { DeleteFiles } from "../../libs/DeleteFiles";
import { ComparePassword, GenerateDate, GenerateMd5, HashPassword } from "../../libs/HandleGenerate";
import { SignJwt } from "../../libs/jwt";
import PeopleModel from "../../models/PeopleModel";
import ps from "../../models/PrismaModel";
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
  departement_id = 0;
  postion_id = 0;
  gid = 0;
  photo = {};

  constructor(data) {
    if (data !== null && data !== undefined) {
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

  // Fungsi untuk mengolah data setelah ditemukan
  async processData(data) {
    if (data) {
      data.departement_name = data.departements ? data.departements.name : null;
      delete data.departements;

      data.position_name = data.position ? data.position.name : null;
      delete data.position;

      return data;
    }
    return false;
  }

  async get() {
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        parent_people: true,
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

    return this.processData(existingData);
  }

  async getAll() {
    return await model.findMany({
      include: {
        parent_people: true,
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
        // catalogues: true,
        // contacts: true,
        // contacts_internal: true,
        // departements: true,
        // inventories: true,
        // inquiries: true,
        // inspections: true,
        // inspection_item: true,
        // inventory_movement: true,
        // purchase_order: true,
      },
    });
  }

  async getGid() {
    const existingData = await model.findUnique({
      where: { gid: +this.gid },
      include: {
        parent_people: true,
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

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.getGid();
    let { photo, ...dataWithoutPhoto } = this;

    if (!this.unique_id) {
      if (existingData) {
        dataWithoutPhoto.unique_id = existingData.unique_id;
      } else {
        const generateId = await GenerateMd5(`${this.gid}`);
        data = { ...data, unique_id: generateId };
      }
    }

    if (!existingData || !existingData.unique_code) {
      const uCode = await GenerateMd5(`${this.name}-${generateDate}`);
      dataWithoutPhoto.unique_code = uCode;
    }

    if (this.password) {
      this.password = await HashPassword(this.password);
    }

    // ubah gid jadi int
    if (dataWithoutPhoto.gid) {
      dataWithoutPhoto.gid = +dataWithoutPhoto.gid;
    }

    const upsert = await ps.$transaction(async (tx) => {
      // Handle file operations
      if (photo) {
        const previousData = await this.get();

        const fileHandler = new FileHandler({ file: photo, createdBy: this.created_by });

        // Upload new file
        const newFile = await fileHandler.upload(tx);

        // Delete previous file
        await fileHandler.deletePreviousFile(tx, previousData);

        dataWithoutPhoto.file_id = newFile.unique_id;
        this.file_id = newFile.unique_id;

        delete this.photo;
      }

      // Upsert people
      var result = await tx.people.upsert({
        where: { gid: +dataWithoutPhoto.gid },
        update: { ...dataWithoutPhoto, updated_at: generateDate },
        create: {
          ...dataWithoutPhoto,
          created_at: generateDate,
          updated_at: generateDate,
          join_date: generateDate,
        },
        include: {
          photo: true,
          parent_people: true,
          contacts: true,
          departements: {
            select: {
              name: true,
            },
          },
          position: {
            select: {
              name: true,
            },
          },
        },
      });

      // Log for upsert
      const peopleLog = {
        dataLog: this,
        reference: "people",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: this.created_by,
        version: 0,
      };

      const logResult = await new HandleLog(peopleLog).create(tx.logs);
      if (!logResult.success) throw new Error(logResult.message);

      result = await this.processData(result);

      return result;
    });

    const token = await SignJwt({ app: "trums", user: upsert });

    return {
      success: true,
      message: upsert,
      token,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_id: this.unique_id },
      data: { ...this },
    });

    this.#set(result);
  }

  async login() {
    const existingData = await this.get();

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
    const find = await this.get();

    if (!find) {
      return {
        success: false,
        message: "user tidak ditemukan",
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
