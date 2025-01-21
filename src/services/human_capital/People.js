import { DeleteFiles } from "../../libs/DeleteFiles";
import { ComparePassword, GenerateDate, HashPassword } from "../../libs/HandleGenerate";
import { SignJwt } from "../../libs/jwt";
import PeopleModel from "../../models/PeopleModel";
import ps from "../../models/PrismaModel";
import { FileHandler } from "../File";
import { HandleLog } from "../Log";

const model = PeopleModel;

export class ServicesPeople {
  // id = undefined;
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

  async getter() {
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        menus: true,
        user_permissions: true,
        parent_people: true,
        position_permissions: true,
        photo: true,
      },
    });
    // this.#set(existingData);

    return existingData;
  }

  async get() {
    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        menus: true,
        permissions: true,
        user_permissions: true,
        parent_people: true,
        position_permissions: true,
        positions: true,
        photo: true,
      },
    });

    return existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: {
        menus: true,
        permissions: true,
        user_permissions: true,
        parent_people: true,
        position_permissions: true,
        positions: true,
        photo: true,
        departements: {
          select: {
            name: true,
          },
        },
        positions: {
          select: {
            name: true,
          },
        },
      },
    });

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    let { photo, ...dataWithoutPhoto } = this;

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
      }

      // Upsert people
      const result = await tx.people.upsert({
        where: { unique_id: this.unique_id },
        update: { ...dataWithoutPhoto, updated_at: generateDate },
        create: {
          ...dataWithoutPhoto,
          created_at: generateDate,
          updated_at: generateDate,
          join_date: generateDate,
        },
        include: {
          photo: true,
          menus: true,
          user_permissions: true,
          parent_people: true,
          position_permissions: true,
          contacts: true,
          departements: {
            select: {
              name: true,
            },
          },
          positions: {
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

      result.departement_name = result.departements ? result.departements.name : null;
      delete result.departements;

      result.position_name = result.positions ? result.positions.name : null;
      delete result.positions;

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

  async detele() {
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
