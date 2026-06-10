import cleanObject from "../../libs/CleanObject";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import MaintenanceTeamMemberModel from "../../models/maintenances/MaintenanceTeamMemberModel";
import ps from "../../models/PrismaModel";
import { ServicesPeople } from "../human_capital/People";
import { HandleLog } from "../Log";
import { ServicesMaintenancesTeam } from "./MaintenancesTeam";

const model = MaintenanceTeamMemberModel;

export class ServicesMaintenancesTeamMember {
  unique_id = "";
  team_id = "";
  pic_id = "";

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

    return !existingData ? false : existingData;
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

    if (!this.team_id) throw new Error("team_id is required");
    if (!this.pic_id) throw new Error("pic_id is required");

    const findTeam = await tx.maintenance_team.findUnique({
      where: {
        unique_id: this.team_id,
      },
    });
    if (!findTeam) throw new Error("team not found");

    const findPic = await new ServicesPeople({ unique_id: this.pic_id }).getGid();
    if (!findPic) throw new Error("pic found");

    if (!this.unique_id) {
      const generateId = await GenerateString();
      this.unique_id = generateId;
    }

    const cek = await tx.maintenance_team_member.findFirst({
      where: {
        AND: [
          {
            team_id: this.team_id,
          },
          {
            pic_id: this.pic_id,
          },
        ],
      },
    });

    if (cek) {
      throw new Error("member sudah ada digroup");
    }

    // upsert
    const result = await tx.maintenance_team_member.upsert({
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
      reference: "maintenances_team_member",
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

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
