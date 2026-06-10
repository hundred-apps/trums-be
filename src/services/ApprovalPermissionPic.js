import cleanObject from "../libs/CleanObject";
import { GenerateDate, GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";
import ps from "../models/PrismaModel";
import { HandleLog } from "./Log";
import { ServicePositionPermissions } from "./PositionPermission";
import { ServiceUserPermissions } from "./UserPermission";

const model = ApprovalPermissionPic;

export class ServiceApprovalPermissionPic {
  unique_id = "";
  permission_id = "";
  pic_id = "";
  step = 0;
  status = "";
  departement_id = "";
  position_id = "";
  created_by = "";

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
    });

    if (!existingData) {
      return false;
    }

    return existingData;
  }

  async getAll() {
    const get = await model.findMany();

    return get;
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    this.version = +newVersion;

    if (this.step) this.step = +this.step;

    if (!existingData) {
      if (!this.permission_id) throw new Error("approve permission pic error : permission_id is required");
      if (!this.pic_id) throw new Error("approve permission pic error : pic_id is required");
    }

    if (!this.unique_id) {
      const uid = await GenerateString();
      this.unique_id = uid;
    }

    if (!existingData) {
      if (this.permission_id) {
        const FindPermission = await validateEntity(
          tx,
          "permissions",
          this.permission_id,
          "approve permission pic error : permission",
        );
      }

      if (this.departement_id) {
        const FindDepartement = await validateEntity(
          tx,
          "departements",
          this.departement_id,
          "approve permission pic error : departement",
        );
      }
    }

    const permissionId = this.permission_id ?? existingData.permission_id;

    if (this.pic_id) {
      await validateEntity(tx, "people", this.pic_id, "approve permission pic error : people");
      const cek = await new ServiceUserPermissions({
        permission_id: permissionId,
        created_by: this.created_by,
        people_id: this.pic_id,
      }).upsert(tx);
    }

    if (this.position_id) {
      await validateEntity(tx, "positions", this.position_id, "approve permission pic error : positions");
      await new ServicePositionPermissions({
        permission_id: permissionId,
        created_by: this.created_by,
        position_id: this.position_id,
      }).upsert(tx);
    }

    // upsert
    const result = await tx.approval_permission_pic.upsert({
      where: {
        unique_id: this.unique_id,
      },
      update: {
        ...this,
        updated_at: generateDate,
        created_by: undefined,
      },
      create: {
        ...this,
        created_at: generateDate,
        updated_at: generateDate,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    // insert log
    const dataLog = {
      dataLog: this,
      reference: "approval_permission_pic",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: this.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    return {
      success: true,
      message: result,
    };
  }

  async save() {
    const result = await model.update({
      where: { unique_code: this.unique_code },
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

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
