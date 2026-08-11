import TableConfig from "../config/TableConfig";
import { HelperGetFiles, HelperInsertFiles } from "../helper/HelperFiles";
import { HelperRelationGetTrails } from "../helper/HelperItemRequestTrail";
import { FindFilesPeople } from "../helper/HelperPeople";
import { HelperPricetagCondition, HelperRefrencePricetag, PricetagRelation } from "../helper/HelperPricetag";
import cleanObject from "../libs/CleanObject";
import { DeleteFiles } from "../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../libs/HandleGenerate";
import { HandleVersion } from "../libs/HandleVersion";
import { validateEntity } from "../libs/ValidityEntity";
import PriceTagModel from "../models/PricetagModel";
import { HandleLog } from "./Log";
import { ServicePaymentTerms } from "./PaymentTerms";
import { ServicePricetagCondition } from "./PricetagCondition";
import { ServicePricetagItem } from "./PricetagItem";
import { ServiceRefrenceTransaction } from "./RefrenceTransaction";

const model = PriceTagModel;
const config = TableConfig["pricetag"];

export class ServicePriceTag {
  unique_id = "";
  unique_code = "";
  name = "";
  location_id = "";
  reference = "";
  reference_id = "";
  reference_version = 1;
  start_date = 0;
  end_date = 0;
  owner_id = "";
  type = "";
  note = "";
  raw_payload = {};
  category = "";
  to_id = "";
  to_version = 0;
  pic_id = "";
  pic_name = "";
  pic_version = 0;
  created_by = "";
  version = 1;
  pricetag_item = [];
  condition = [];
  files = [];
  type_file = "";
  payment_terms = [];
  ref_trans_adj = [];

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });
    Object.assign(this, data);
  }

  async get() {
    if (!this.unique_id) return false;
    const { page = 1, limit = 10 } = await this;
    const skip = (page - 1) * limit;

    config.includes.pricetag_item = { ...config.includes.pricetag_item, skip: parseInt(skip), take: parseInt(limit) };

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: config.includes,
    });

    if (!existingData) return false;

    await PricetagRelation(existingData);

    const FilesPeople = await FindFilesPeople(existingData.people);

    return existingData;
  }

  async getAll() {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const totalData = await model.count({ where: filter });

    config.includes.pricetag_item = { ...config.includes.pricetag_item, skip: parseInt(skip), take: parseInt(limit) };

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: config.includes,
    });

    if (get.length > 0) {
      for (const e of get) {
        await PricetagRelation(e);
      }
    }

    return {
      currentPage: parseInt(page),
      total_page: Math.ceil(totalData / limit),
      total_data: totalData,
      query: get,
    };
  }

  async upsert(tx) {
    let savedFiles = [];
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const newVersion = await HandleVersion(existingData);
    const { pricetag_item, condition, ref_trans_adj, payment_terms, files, type_file, ...data } = await this;
    data.version = +newVersion;
    savedFiles = files;

    if (data.start_date) data.start_date = +data.start_date;
    if (data.end_date) data.end_date = +data.end_date;
    if (data.version) data.version = +data.version;
    if (data.reference_version) data.reference_version = +data.reference_version;
    if (data.to_version) data.to_version = +data.to_version;
    if (data.pic_version) data.pic_version = +data.pic_version;
    if (data.raw_payload) data.raw_payload = JSON.parse(data.raw_payload);

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    try {
      if (!data.unique_code && !existingData.unique_code) {
        const Ucode = await GenerateUniqueCode("PRICETAG");
        data.unique_code = Ucode;

        if (data.category === "penawaran") {
          data.unique_code = await generatePricetagCode(tx.pricetag, "QUO/TMP");
        }
      }

      if (!existingData) {
        if (data.owner_id) {
          const findOwner = await validateEntity(tx, "contacts", data.owner_id, "pricetag error : owner");
        }

        if (data.to_id) {
          const FindTo = await validateEntity(tx, "contacts", data.to_id, "pricetag error : to");
          data.to_version = data.to_version ? +data.to_version : FindTo.version;
        }

        if (data.pic_id) {
          const findContact = await validateEntity(tx, "contacts", data.pic_id, "pricetag error : pic");
          data.pic_version = data.pic_version ? +data.pic_version : findContact.version;
          data.pic_name = data.pic_name ? data.pic_name : findContact.name;
        }

        if (data.reference === "canvassing") {
          if (!data.reference_id) throw new Error("pricetag error : reference_id is required");
          const findCanvasssing = await validateEntity(
            tx,
            "canvassing",
            data.reference_id,
            "pricetag error : canvassing",
          );
          if (data.reference_version)
            data.reference_version = data.reference_version ? +data.reference_version : findCanvasssing.version;
        }
      }

      // handle file
      if (files && files.length > 0) {
        const upsertFiles = await HelperInsertFiles(tx, files, data, "pricetag", type_file);

        if (data.reference === "document") {
          if (upsertFiles[0].success) {
            data.reference_id = upsertFiles[0].message?.unique_id;
          }
        }
      }

      const result = await tx.pricetag.upsert({
        where: { unique_id: data.unique_id },
        update: { ...data, updated_at: generateDate, created_by: undefined },
        create: { ...data, created_at: generateDate, updated_at: generateDate },
      });
      if (!result) throw new Error(`Failed to upsert result`);

      // Di bagian awal sebelum loop batch
      if (pricetag_item?.length > 0) {
        for (const item of pricetag_item) {
          // pastikan data benar
          item.tag_id = result.unique_id;
          item.created_by = data.created_by;

          if (!item.tag_id) {
            // console.error("tag_id is missing!");
            continue;
          }

          if (item.files) {
            for (const file of item.files) {
              savedFiles.push(file);
            }
          }

          const PricetagItem = new ServicePricetagItem(item);

          await PricetagItem.upsert(tx);
        }
      }

      if (condition?.length > 0) {
        for (const dataCondition of condition) {
          dataCondition.tag_id = result.unique_id;
          const upsertCondition = await new ServicePricetagCondition(dataCondition).upsert(tx);
        }
      }

      if (ref_trans_adj && ref_trans_adj.length > 0) {
        for (const adj of ref_trans_adj) {
          adj.reference = "pricetag";
          adj.reference_id = result.unique_id;
          adj.created_by = data.created_by;

          const upsertAdj = await new ServiceRefrenceTransaction(adj).upsert(tx);
        }
      }

      if (payment_terms && payment_terms.length > 0) {
        for (let i = 0; i < payment_terms.length; i++) {
          const term = payment_terms[i];

          term.reference = "offer";
          term.reference_id = result.unique_id;
          term.created_by = data.created_by;
          term.order = i + 1; // urutan mulai dari 1

          const servicePaymentTerms = new ServicePaymentTerms(term);
          const payment = await servicePaymentTerms.upsert(tx);
        }
      }

      const dataLog = {
        dataLog: data,
        reference: "pricetag",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
        version: +newVersion,
      };
      const log = await new HandleLog(dataLog);
      const insertLog = await log.create(tx.logs);
      if (!insertLog.success) throw new Error(insertLog.message);

      const find = await tx.pricetag.findUnique({
        where: { unique_id: result.unique_id },
        include: {
          pricetag_item: {
            include: {
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
          pricetag_condition: true,
          location: true,
          owner: true,
          to: true,
          people: {
            select: {
              name: true,
              phone: true,
            },
          },
        },
      });

      return { success: true, message: find };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }
      return { success: false, message: error.message || "An error occurred" };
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
    if (!find) return { success: false, message: "data tidak ditemukan" };
    const hapus = await model.delete({ where: { unique_id: this.unique_id } });
    return { success: true, message: "berhasil hapus" };
  }
}
