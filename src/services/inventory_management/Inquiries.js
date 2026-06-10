import TableConfig from "../../config/TableConfig";
import { HelperDeleteFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { InquiriesGetRelation, RelationInquiries } from "../../helper/HelperInquiries";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { ValidateEnum } from "../../libs/ValidateEnum";
import { validateEntity } from "../../libs/ValidityEntity";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import PurchaseOrder from "../../models/PurchaseOrderModel";
import { ServicesItemRequest } from "../ItemRequest";
import { HandleLog } from "../Log";
import { ServicesMaintenances } from "../maintenances_management/Maintenances";

const model = InquiriesModel;
const config = TableConfig["inquiries"];

export class ServicesInquiries {
  unique_id = "";
  unique_code = "";
  date = 0;
  reference = "";
  reference_id = "";
  request_by_id = "";
  request_by_version = 0;
  status = "";
  priority = "";
  description = "";
  catalogue_id = "";
  location_id = "";
  location_version = 0;
  catalogue_name = "";
  type = "";
  request_to_id = "";
  request_to_version = 1;
  address_id = "";
  address_version = 1;
  created_by = "";
  item_request = [];
  files = [];
  type_file = "";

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

  async processGet(existingData, reference) {
    if (existingData.reference) {
      if (reference.canvassing) {
        let maintenances = await new ServicesMaintenances({ unique_id: existingData.reference_id });
        let find = await maintenances.get();
        existingData.reference_data = find ? find : null;
      }

      if (reference.so || reference.po) {
        let FindSo = await PurchaseOrder.findUnique({
          where: {
            unique_id: existingData.reference_id,
            type: "so",
          },
        });

        existingData.reference_data = FindSo ?? null;
      }
    }

    return existingData;
  }

  async get(relation) {
    const { page = 1, limit = 10, filter } = await this;
    const skip = (page - 1) * limit;

    if (!this.unique_id) {
      return false;
    }

    const { reference, ...include } = config.includes;

    // include.item_request = {
    //   ...include.item_request,
    //   skip: parseInt(skip),
    //   take: parseInt(limit),
    // };

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: include,
    });

    if (!existingData) {
      return false;
    }

    await RelationInquiries(existingData, reference);

    return await InquiriesGetRelation(existingData, reference);
  }

  async getAll(relation) {
    const { page, limit, filter } = await this;
    const skip = (page - 1) * limit;
    const { reference, ...include } = relation;

    // Dapatkan total data yang memenuhi filter
    const totalData = await model.count({
      where: filter,
    });

    const get = await model.findMany({
      where: filter,
      skip: parseInt(skip),
      take: parseInt(limit),
      include: include,
    });

    for (const item of get) {
      await RelationInquiries(item, reference);

      await InquiriesGetRelation(item, reference);
    }

    return {
      current_page: parseInt(page),
      total_page: Math.ceil(totalData / limit), // Gunakan total data
      total_data: totalData, // Total data dari query count
      query: get,
    };
  }

  async upsert(tx, relation) {
    let savedFiles;
    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get(relation);
      let { item_request, files, type_file, ...dataInquiries } = this;

      const newVersion = await HandleVersion(existingData);
      dataInquiries.version = +newVersion;

      // simpan path untuk rollback jika error
      savedFiles = files;

      if (dataInquiries.status) {
        const num = [
          "progress",
          "draft",
          "waiting",
          "approve",
          "done",
          "cancelled",
          "repair",
          "repair",
          "rab",
          "canvassing",
          "quotation",
          "delivery",
        ];
        await ValidateEnum(dataInquiries.status, num, "");
      }

      if (dataInquiries.date) dataInquiries.date = +dataInquiries.date;
      if (dataInquiries.request_by_version) dataInquiries.request_by_version = +dataInquiries.request_by_version;
      if (dataInquiries.request_to_version) dataInquiries.request_to_version = +dataInquiries.request_to_version;
      if (dataInquiries.location_version) dataInquiries.location_version = +dataInquiries.location_version;
      if (dataInquiries.address_version) dataInquiries.address_version = +dataInquiries.address_version;

      if (!dataInquiries.unique_id) {
        const uid = await GenerateString();
        dataInquiries.unique_id = uid;
      }

      if (!dataInquiries.unique_code && !existingData.unique_code) {
        const Ucode = await generatePricetagCode(tx.inquiries, `INQ/TMP`.toUpperCase());
        dataInquiries.unique_code = Ucode;
      }

      if (!existingData) {
        // request_by
        if (dataInquiries.request_by_id) {
          const FindRequest = await tx.contacts.findFirst({
            where: {
              OR: [
                {
                  unique_id: dataInquiries.request_by_id,
                },
                {
                  internal_id: dataInquiries.request_by_id,
                },
              ],
            },
          });

          if (!FindRequest) {
            throw new Error(
              `request_by (contact) with unique_id or internal_id ${dataInquiries.request_by_id} not found`,
            );
          }

          dataInquiries.request_by_id = FindRequest.unique_id;

          dataInquiries.request_by_version = dataInquiries.request_by_version
            ? +dataInquiries.request_by_version
            : FindRequest.version;
        }

        // request_to
        if (dataInquiries.request_to_id) {
          const FindRequestTo = await validateEntity(
            tx,
            "contacts",
            dataInquiries.request_to_id,
            "request_to (contact)",
          );
          dataInquiries.request_to_version = dataInquiries.request_to_version
            ? +dataInquiries.request_to_version
            : FindRequestTo.version;
        }

        // address
        if (dataInquiries.address_id) {
          const FindAddress = await validateEntity(tx, "address", dataInquiries.address_id, "address");
          dataInquiries.address_version = dataInquiries.address_version
            ? +dataInquiries.address_version
            : FindAddress.version;
        }

        // location
        if (dataInquiries.location_id) {
          const FindLocation = await validateEntity(tx, "catalogues", dataInquiries.location_id, "location");
          dataInquiries.location_version = dataInquiries.location_version
            ? +dataInquiries.location_version
            : FindLocation.version;
        }
      }

      // const upsert = await ps.$transaction(async (tx) => {
      // Upsert inquiries
      let result = await tx.inquiries.upsert({
        where: { unique_id: dataInquiries.unique_id },
        update: { ...dataInquiries, updated_at: generateDate, created_by: undefined },
        create: { ...dataInquiries, created_at: generateDate, updated_at: generateDate },
      });

      if (!result) throw new Error(`Failed to upsert ${result}`);

      // handle item request
      if (item_request?.length >= 1) {
        for (const e of this.item_request) {
          e.inquiry_id = dataInquiries.unique_id;
          e.created_by = this.created_by;

          if (e.catalogue_name) {
            e.catalogue_name = e.catalogue_name;
          }

          if (e.unit_name) {
            e.unit_name = e.unit_name;
          }

          await new ServicesItemRequest(e).upsert(tx);
        }
      }

      // handle file
      await HelperInsertFiles(tx, files, result, "inquiries", type_file);

      // Insert log
      const logData = {
        dataLog: dataInquiries,
        reference: "inquiries",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: dataInquiries.created_by,
        version: +newVersion,
      };

      const log = await new HandleLog(logData).create(tx.logs);
      if (!log.success) throw new Error(log.message);

      const { reference, ...includes } = config.includes;

      const find = await tx.inquiries.findUnique({
        where: { unique_id: result.unique_id },
        include: includes,
      });

      if (find && !existingData) {
        find.requester = await dataInquiries.created_by;

        const send = await sendWhatsappNotification("create_inquiry", find);
      }

      return {
        success: true,
        message: find,
        action: existingData ? "update" : "add",
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`inquiries error : Failed to upsert  ${error.message}`);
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
    if (!this.unique_id) return false;

    const find = await model.findUnique({
      where: {
        unique_id: this.unique_id,
      },
    });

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

    const DeleteFiles = await HelperDeleteFiles("inquiries", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
