import TableConfig from "../../config/TableConfig";
import { GetInquirySource } from "../../helper/HelperCanvassing";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { HelperGetTransactionRef, HelperRefrenceTransaction } from "../../helper/HelperRefrenceTransaction";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { validateEntity } from "../../libs/ValidityEntity";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import ps from "../../models/PrismaModel";
import CanvassingModel from "../../models/scm/CanvassingModel";
import { HandleLog } from "../Log";
import { ServicesCanvassingItem } from "./CanvassingItem";
import { ServiceCanvassingItemVendorSummery } from "./CanvassingItemVendorSummery";

const model = CanvassingModel;
const config = TableConfig["canvassing"];

export class ServicesCanvassing {
  unique_id = "";
  unique_code = "";
  source_document = "";
  description = "";
  status = "";
  payment_term = "";
  tempo_value = 0;
  tempo_unit = "";
  address_id = "";
  address_version = 0;

  note = "";
  version = 0;
  created_by = "";
  canvassing_item = [];
  files = [];
  files = [];
  reference_transaction = [];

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
      include: config.includes,
    });

    if (existingData) {
      await GetInquirySource(existingData);

      const findFiles = await HelperGetFiles("canvassing", existingData.unique_id);
      existingData.files = findFiles;

      await HelperGetTransactionRef("canvassing", existingData);

      return existingData;
    } else {
      return false;
    }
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
      include: config.includes,
    });

    const enrichedData = [];
    for (const item of get) {
      await GetInquirySource(item);

      const findFiles = await HelperGetFiles("canvassing", item.unique_id);
      item.files = findFiles;
      await HelperGetTransactionRef("canvassing", item);

      enrichedData.push(item);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: enrichedData,
    };
  }

  async #newVersion() {
    const existingData = await this.get();

    const newVersion = existingData ? existingData.version + 1 : 1;
    return newVersion;
  }

  async upsert() {
    let savedFiles = [];
    const [newVersion, generateDate, existingData] = await Promise.all([
      this.#newVersion(),
      GenerateDate(),
      this.get(),
    ]);

    // setup data
    const { canvassing_items, files, canvassing_items_vendor_summery, reference_transaction, ...dataWithOutItem } =
      this;
    dataWithOutItem.unique_id ||= await GenerateString();
    dataWithOutItem.unique_code ||= existingData.unique_code || (await GenerateUniqueCode("CANVASSING"));

    // simpan path untuk rollback jika error
    savedFiles = files;

    if (dataWithOutItem.tempo_value) dataWithOutItem.tempo_value = +dataWithOutItem.tempo_value;

    // transaction
    return ps.$transaction(async (tx) => {
      try {
        // handle address
        if (dataWithOutItem.address_id) {
          const findAddress = await validateEntity(tx, "address", dataWithOutItem.address_id, "address");
          if (findAddress)
            dataWithOutItem.address_version = dataWithOutItem.address_version
              ? +dataWithOutItem.address_version
              : findAddress.version;
        }

        const result = await tx.canvassing.upsert({
          where: { unique_id: dataWithOutItem.unique_id },
          update: { ...dataWithOutItem, updated_at: generateDate, version: +newVersion },
          create: { ...dataWithOutItem, created_at: generateDate, updated_at: generateDate, version: +newVersion },
        });

        if (!result) throw new Error(`Failed to upsert ${result}`);

        // handle reference_transaction
        await HelperRefrenceTransaction(tx, reference_transaction, dataWithOutItem, "canvassing");

        // handle file
        await HelperInsertFiles(tx, files, result, "canvassing");

        // handle canvassing_items
        if (canvassing_items?.length > 0) {
          const baseData = {
            canvassing_id: dataWithOutItem.unique_id,
            created_by: dataWithOutItem.created_by,
          };

          // Process request items dan simpan mapping
          const catalogueMap = new Map();
          await Promise.all(
            canvassing_items
              .filter((item) => item.type_item === "request")
              .map(async (item) => {
                Object.assign(item, baseData);
                const upsertCanvasItem = await new ServicesCanvassingItem(item).upsert(tx);

                catalogueMap.set(upsertCanvasItem.message.catalogue_id, upsertCanvasItem.message.unique_id);
              })
          );

          // Process equivalent items
          await Promise.all(
            canvassing_items
              .filter((item) => item.type_item === "equivalent")
              .map(async (item) => {
                Object.assign(item, baseData);
                if (catalogueMap.has(item.equivalent_id)) {
                  item.equivalent_id = catalogueMap.get(item.equivalent_id);
                }
                const upsertEquivalent = await new ServicesCanvassingItem(item).upsert(tx);
                return upsertEquivalent;
              })
          );
        }

        // handle canvassing_items_vendor_summery
        if (canvassing_items_vendor_summery && canvassing_items_vendor_summery?.length > 0) {
          // await Promise.all(
          //   canvassing_items_vendor_summery.map((e) => {
          //     Object.assign(e, { canvassing_id: dataWithOutItem.unique_id, created_by: dataWithOutItem.created_by });
          //     return new ServiceCanvassingItemVendorSummery(e).upsert(tx);
          //   })
          // );

          for (const item_summery of canvassing_items_vendor_summery) {
            item_summery.canvassing_id = dataWithOutItem.unique_id;
            item_summery.created_by = dataWithOutItem.created_by;

            const UpsertItemSummery = await new ServiceCanvassingItemVendorSummery(item_summery).upsert(tx);
          }
        }

        const logData = {
          dataLog: dataWithOutItem,
          reference: "canvassing",
          reference_id: result.unique_id,
          action: existingData ? "update" : "add",
          created_by: dataWithOutItem.created_by,
          version: +newVersion,
        };

        const insertLog = await new HandleLog(logData).create(tx.logs);
        if (!insertLog?.success) throw new Error(insertLog.message);

        return {
          success: true,
          message: await tx.canvassing.findUnique({
            where: { unique_id: dataWithOutItem.unique_id },
            include: config.includes,
          }),
        };
      } catch (error) {
        if (savedFiles && savedFiles?.length >= 1) {
          for (const filePath of savedFiles) {
            await DeleteFiles(filePath.filename);
          }
        }

        throw new Error(`canvassing error : Failed to upsert  ${error}`);
      }
    });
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

    const DeleteFiles = await HelperDeleteFiles("canvassing", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
