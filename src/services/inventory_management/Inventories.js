import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import CataloguesModel from "../../models/CataloguesModel";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import ps from "../../models/PrismaModel";
import UnitsModel from "../../models/UnitsModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";

const model = InventoriesModel;

export class ServicesInventories {
  unique_id = "";
  unique_code = "";
  catalogue_id = "";
  catalogue_name = "";
  location_id = "";
  location_name = "";
  is_traceable = false;
  sn = "";
  unit_id = "";
  unit_name = "";
  quantity = 0;
  cost = 0;
  created_by = "";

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

  async get() {
    if (!this.unique_id) {
      return null;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        catalogue: true,
        unit: true,
        inspection_item: true,
        inventory_movement_item: true,
        location: true,
        people: true,
        item_request: true,
      },
    });

    return existingData;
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
        catalogue: true,
        unit: true,
        inspection_item: true,
        inventory_movement_item: true,
        location: true,
        people: true,
        item_request: true,
      },
    });

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();

    if (!existingData || !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVENTORY");
      this.unique_code = Ucode;
    }

    const upsert = await ps.$transaction(async (tx) => {
      try {
        // Handle catalogue insertion
        if (!this.catalogue_id || !this.location_name) {
          this.catalogue_id = await this.handleCatalogue(tx, this.catalogue_name, this.created_by);
        }

        // Handle location
        if (!this.location_id || !this.location_name) {
          this.location_id = await this.handleCatalogue(tx, this.location_name, this.created_by, "place");
        }

        // Handle unit insertion
        if (!this.unit_id) {
          if (this.unit_name) {
            this.unit_id = await this.handleUnit(tx, this.unit_name, this.created_by);
          }
        }

        delete this.catalogue_name;
        delete this.location_name;

        const find = await tx.inventories.findFirst({
          where: {
            AND: [
              {
                catalogue_id: this.catalogue_id,
              },
              {
                location_id: this.location_id,
              },
              {
                is_traceable: false,
              },
            ],
          },
        });

        if (find) {
          this.unique_id = find.unique_id;
          this.unique_code = find.unique_code;
          this.quantity = find.quantity + this.quantity;
        }

        // Insert or update inventories
        const result = await tx.inventories.upsert({
          where: {
            unique_id: this.unique_id,
          },
          update: {
            ...this,
            updated_at: generateDate,
          },
          create: {
            ...this,
            created_at: generateDate,
            updated_at: generateDate,
          },
          include: {
            catalogue: true,
            unit: true,
            location: true,
          },
        });

        if (!result.unique_id) {
          throw new Error(`Failed to upsert ${result}`);
        }

        // Insert log
        await this.insertLog({
          data: this,
          reference: "inventories",
          referenceId: result.unique_id,
          action: existingData ? "update" : "add",
          createdBy: this.created_by,
          transaction: tx.logs,
        });

        return result;
      } catch (error) {
        throw new Error(`Failed to upsert ${error}`);
      }
    });

    return {
      success: true,
      message: upsert,
    };
  }

  // handle catalogue
  async handleCatalogue(tx, catalogueName, createdBy, type = "item") {
    const date = await GenerateDate();
    // const find = await CataloguesModel.findMany();
    // const existingCatalogue = find.find((e) => e.name?.trim().toLowerCase() === catalogueName?.trim().toLowerCase());

    // if (existingCatalogue) {
    //   return existingCatalogue.unique_id;
    // } else {
    const uid = await GenerateString();
    const uCode = await GenerateUniqueCode("CATALOGUE");

    const dataCatalogue = {
      unique_id: uid,
      unique_code: uCode,
      name: catalogueName,
      type: type,
      created_by: createdBy,
    };

    const catalogue = await tx.catalogues.create({
      data: {
        ...dataCatalogue,
        version: 1,
        created_at: date,
        updated_at: date,
      },
    });

    // Insert log
    await this.insertLog({
      data: catalogue,
      reference: "catalogues",
      referenceId: catalogue.unique_id,
      action: "add",
      createdBy: this.created_by,
      transaction: tx.logs,
    });

    return uid;
    // }
  }

  // handle unit
  async handleUnit(tx, unitName, createdBy) {
    const date = await GenerateDate();
    // const find = await UnitsModel.findMany();
    // const existingUnit = find.find((e) => e.name?.trim().toLowerCase() === unitName?.trim().toLowerCase());

    // if (existingUnit) {
    //   return existingUnit.unique_id;
    // } else {
    const uid = await GenerateString();
    const dataUnit = {
      unique_id: uid,
      name: unitName,
      created_by: createdBy,
    };

    const units = await tx.units.create({
      data: {
        ...dataUnit,
        created_at: date,
        updated_at: date,
      },
    });

    // Insert log
    await this.insertLog({
      data: units,
      reference: "units",
      referenceId: units.unique_id,
      action: "add",
      createdBy: this.created_by,
      transaction: tx.logs,
    });

    return units.unique_id;
    // }
  }

  //  insert log
  async insertLog({ data, reference, referenceId, action, createdBy, transaction }) {
    const dataLog = {
      dataLog: data,
      reference: reference,
      reference_id: referenceId,
      action: action,
      created_by: createdBy,
      version: 0,
    };

    const log = new HandleLog(dataLog);
    const insertLog = await log.create(transaction);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }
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

  async newUpsert(data) {
    try {
      const date = await GenerateDate();

      await ps.$transaction(async (tx) => {
        for (const item of data) {
          const existingData = await this.get({ unique_id: item.unique_id });

          if (!existingData || !existingData.unique_code) {
            const Ucode = await GenerateUniqueCode("INVENTORY");
            item.unique_code = Ucode;
          }

          // Insert or update inventories
          const result = await tx.inventories.upsert({
            where: {
              unique_id: item.unique_id,
            },
            update: {
              ...item,
              updated_at: date,
            },
            create: {
              ...item,
              created_at: date,
              updated_at: date,
            },
            include: {
              catalogue: true,
              unit: true,
              location: true,
            },
          });

          // Simulasi error jika sn adalah 1
          if (!result) {
            throw new Error("Simulated error on second iteration");
          }
        }
      });
      // console.log("Transaction committed successfully");
    } catch (error) {
      // console.error("Transaction failed:", error.message);
    }
  }
}
