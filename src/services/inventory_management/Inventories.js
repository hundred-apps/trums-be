import TableConfig from "../../config/TableConfig";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import { CatalogueExample } from "../Catalogues";
import { HandleLog } from "../Log";
import { ServicesUnits } from "../Units";

const model = InventoriesModel;
const config = TableConfig["inventories"];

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
  selling_price = 0;
  created_by = "";
  files = [];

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
      where: { unique_id: this.unique_id, is_deleted: false },
      include: config.includes,
    });

    return !existingData ? false : existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: { ...filter, is_deleted: false },
    });

    const get = await model.findMany({
      where: { ...filter, is_deleted: false },
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { files, ...dataWithoutFiles } = this;

    dataWithoutFiles.version = +newVersion;

    if (dataWithoutFiles.selling_price) dataWithoutFiles.selling_price = +dataWithoutFiles.selling_price;
    if (dataWithoutFiles.quantity) dataWithoutFiles.quantity = +dataWithoutFiles.quantity;
    if (dataWithoutFiles.cost) dataWithoutFiles.cost = +dataWithoutFiles.cost;
    if (dataWithoutFiles.is_traceable) dataWithoutFiles.is_traceable = JSON.parse(dataWithoutFiles.is_traceable);

    if (!dataWithoutFiles.unique_id) {
      const uid = await GenerateString();
      dataWithoutFiles.unique_id = uid;
    }

    if (!dataWithoutFiles.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVENTORY");
      dataWithoutFiles.unique_code = Ucode;
    }

    // handle quantity
    if (dataWithoutFiles.is_traceable && !existingData?.quantity && dataWithoutFiles.quantity == null) {
      dataWithoutFiles.quantity = 1;
    }

    const catalogue = await this.handleCatalogue(
      tx,
      dataWithoutFiles.catalogue_name,
      dataWithoutFiles.created_by,
      "item",
    );
    dataWithoutFiles.catalogue_id = await catalogue.unique_id;

    const location = await this.handleCatalogue(
      tx,
      dataWithoutFiles.location_name,
      dataWithoutFiles.created_by,
      "place",
    );
    dataWithoutFiles.location_id = await location.unique_id;

    delete dataWithoutFiles.catalogue_name;
    delete dataWithoutFiles.location_name;

    if (dataWithoutFiles.catalogue_id && dataWithoutFiles.location_id && dataWithoutFiles.is_traceable === false) {
      const find = await tx.inventories.findFirst({
        where: {
          AND: [
            { catalogue_id: { contains: dataWithoutFiles.catalogue_id } },
            { location_id: { contains: dataWithoutFiles.location_id } },
            { is_traceable: false },
          ],
        },
      });

      if (find) {
        dataWithoutFiles.unique_id = find.unique_id;
        dataWithoutFiles.unique_code = find.unique_code;
        dataWithoutFiles.quantity = find.quantity + dataWithoutFiles.quantity;
      }
    }

    // Insert or update inventories
    const result = await tx.inventories.upsert({
      where: {
        unique_id: dataWithoutFiles.unique_id,
      },
      update: {
        ...dataWithoutFiles,
        updated_at: generateDate,
      },
      create: {
        ...dataWithoutFiles,
        created_at: generateDate,
        updated_at: generateDate,
      },
      include: config.includes,
    });

    if (files) {
      const fileCatalog = await this.#handleFiles(files, result.unique_id, tx.file_inventories);
      if (!fileCatalog.success) throw new Error(fileCatalog.message);
    }

    if (!result.unique_id) throw new Error(`Failed to upsert ${result}`);

    const find = await tx.inventories.findUnique({
      where: {
        unique_id: result.unique_id,
      },
      include: config.includes,
    });

    return {
      success: true,
      message: find,
    };
  }

  async #handleFiles(files, InventoryId, prisma) {
    const fileCatalogue = await Promise.all(
      files.map(async (file) => {
        const timestamp = await GenerateDate();

        return {
          unique_id: file.filename.split(".")[0],
          inventory_id: InventoryId,
          filename: file.filename,
          filename_original: file.originalname,
          mime_type: file.mimetype,
          image_path: "files",
          created_at: timestamp,
        };
      }),
    );

    const create = await prisma.createMany({ data: fileCatalogue });

    return create ? { success: true, message: "berhasil" } : { success: false, message: create };
  }

  /**
   * update quantity tipe ('in' atau 'out')
   *
   * in = ditambah
   * out = dikurang
   *
   * @param {import('@prisma/client').PrismaClient} tx - Prisma transaction instance
   * @param {string} type - Tipe transaksi, bisa 'in' atau 'out'
   * @returns {Promise<Array>} Daftar transaksi yang sesuai dengan tipe
   */
  async update_quantity(tx, type) {
    // Validate input type
    if (!["in", "out"].includes(type)) {
      throw new Error("inventory movement error : type must be 'in' or 'out'");
    }

    // Prepare data
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);

    // Check if data exists
    if (!existingData) {
      throw new Error(`Inventory not found `);
    }

    // Calculate new quantity
    let newQuantity;
    if (type === "in") {
      newQuantity = +existingData.quantity + +this.quantity;
    } else if (type === "out") {
      // type === "out" validation
      // if (+existingData.quantity === 0) {
      //   throw new Error("Stok kosong");
      // }
      // if (+existingData.quantity < +this.quantity) {
      //   throw new Error(
      //     `Stok tidak mencukupi: diminta ${+this.quantity} unit, tetapi hanya tersedia ${+existingData.quantity} unit.`
      //   );
      // }
      // newQuantity = +existingData.quantity - +this.quantity;
    } else {
      throw new Error(`type must in or out`);
    }

    // Update inventory
    const result = await tx.inventories.update({
      where: { unique_id: this.unique_id },
      data: {
        quantity: +newQuantity,
        version: +newVersion,
        updated_at: generateDate,
      },
      include: config.includes,
    });

    if (!result.unique_id) {
      throw new Error(`Failed to update inventory: ${result}`);
    }

    return {
      success: true,
      message: result,
    };
  }

  // handle catalogue
  async handleCatalogue(tx, catalogueName, createdBy, type) {
    const dataCatalogue = {
      name: catalogueName,
      type: type,
      created_by: createdBy,
    };

    if (!catalogueName) return false;

    dataCatalogue.unique_id = type === "item" ? this.catalogue_id : this.location_id;

    const catalogue = await new CatalogueExample(dataCatalogue);
    let cek = true;

    if (!dataCatalogue.unique_id) {
      cek = false;
    } else {
      const find = await tx.catalogues.findUnique({
        where: {
          unique_id: dataCatalogue.unique_id,
        },
      });
      if (!find) {
        cek = false;
      } else {
        cek = find;
      }
    }

    if (!cek) {
      const upsert = await catalogue.upsert(tx);

      return upsert.message;
    } else {
      return cek;
    }
  }

  // handle unit
  async handleUnit(tx, unitName, createdBy) {
    const dataUnit = {
      name: unitName,
      created_by: createdBy,
    };

    if (this.unit_id) {
      dataUnit.unique_id = this.unit_id;
    }

    const unit = await new ServicesUnits(dataUnit);
    const upsert = await unit.upsert(tx);

    return upsert.message;
  }

  //  insert log
  async insertLog({ data, reference, referenceId, action, createdBy, transaction, newVersion }) {
    const dataLog = {
      dataLog: data,
      reference: reference,
      reference_id: referenceId,
      action: action,
      created_by: createdBy,
      version: +newVersion,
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

  async delete(hard = false) {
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

    if (find?.catalogue_id) {
      const cat = new CatalogueExample({ unique_id: find.catalogue_id });
      const findCat = await cat.get();
      if (findCat) {
        await cat.delete();
      }
    }

    if (find?.files.length > 0) {
      for (const element of find.files) {
        await DeleteFiles(element.filename);
      }
    }

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
