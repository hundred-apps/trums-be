import cleanObject from "../../libs/CleanObject";
import { handleKeyword } from "../../libs/HandleColumnSearch";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";
import ps from "../../models/PrismaModel";
import PricelistModel from "../../models/sales/PricelistModel";
import { HandleLog } from "../Log";
import { ServiceOffers } from "../Offers";
import { ServicesPricelistContact } from "./PricelistContact";
import { ServicePricelistItem } from "./PricelistItem";

const model = PricelistModel;

export class ServicesPricelist {
  unique_id = "";
  name = "";
  location_id = "";
  location_version = "";
  created_by = "";
  pricelist_item = [];
  reference = "";
  reference_id = "";
  starting_date = 0;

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
      include: {
        people: true,
        pricelist_contact: true,
        invoice_item: true,
        location: true,
        pricelist_item: {
          include: {
            inventories: {
              include: {
                catalogue: true,
              },
            },
          },
        },
      },
    });

    if (existingData.reference === "offer") {
      const FindOffer = await new ServiceOffers({ unique_id: existingData.reference_id }).get();
      if (FindOffer) {
        existingData.offer = FindOffer;
      }
    }

    return !existingData ? false : existingData;
  }

  async GetWithContact(keyword) {
    if (!this.contact_id && !this.location_id) {
      return false;
    }

    var result = [];

    let whereClause = { OR: [] };

    if (this.contact_id) whereClause.OR.push({ contact_id: this.contact_id });

    if (this.location_id) whereClause.OR.push({ location_id: this.location_id });

    if (keyword) {
      const orConditions = [
        {
          pricelist_item: {
            some: {
              inventories: {
                sn: {
                  contains: keyword,
                },
              },
            },
          },
        },
        {
          pricelist_item: {
            some: {
              inventories: {
                unit_name: {
                  contains: keyword,
                },
              },
            },
          },
        },
        {
          pricelist_item: {
            some: {
              inventories: {
                catalogue: {
                  name: {
                    contains: keyword,
                  },
                },
              },
            },
          },
        },
      ];

      // Tambahkan OR ke whereClause
      whereClause.OR = orConditions;
    }

    const existingData = await model.findMany({
      where: whereClause,
      include: {
        pricelist_item: {
          include: {
            inventories: {
              include: {
                catalogue: true,
                unit: true,
              },
            },
          },
        },
        people: true,
        pricelist_contact: true,
        invoice_item: true,
        location: true,
      },
    });

    if (existingData.length >= 1) {
      for (const data of existingData) {
        for (const data of existingData) {
          for (const item of data.pricelist_item) {
            if (data.contact_id !== this.contact_id) item.selling_price = 0;

            result.push({ ...item.inventories, pricelist_item: item });
          }
        }

        // Ambil hanya data terakhir untuk setiap unique_id
        const filteredResult = Object.values(
          result.reduce((acc, item) => {
            acc[item.unique_id] = item; // Menyimpan item terbaru untuk unique_id
            return acc;
          }, {})
        );

        // Hapus field inventories dari dalam pricelist_item
        for (const dataResult of filteredResult) {
          delete dataResult.pricelist_item.inventories;
        }

        if (data.reference === "offer") {
          const FindOffer = await new ServiceOffers({ unique_id: data.reference_id }).get();
          if (FindOffer) {
            data.offer = FindOffer;
          }
        }

        return filteredResult;
      }
    } else {
      return false;
    }

    // return !existingData ? false : existingData;
  }

  async TestGetWithContact(keyword) {
    if (!this.contact_id && !this.location_id) {
      return false;
    }

    let whereClause = { AND: [], OR: [] };

    if (this.location_id) {
      whereClause.AND.push({
        location_id: {
          contains: this.location_id,
        },
      });
    }

    if (keyword) {
      const orConditions = [
        {
          sn: {
            contains: keyword,
          },
        },
        {
          unit_name: {
            contains: keyword,
          },
        },
        {
          catalogue: {
            name: {
              contains: keyword,
            },
          },
        },
      ];

      whereClause.OR.push(...orConditions);
    } else {
      delete whereClause.OR;
    }

    const existingData = await InventoriesModel.findMany({
      where: whereClause,
      include: {
        catalogue: true,
        unit: true,
        pricelists_item: {
          include: {
            pricelist: true,
          },
        },
      },
    });

    if (existingData.length >= 1) {
      for (const data of existingData) {
        if (data.pricelists_item.length >= 1) {
          const lastItem = data.pricelists_item[data.pricelists_item.length - 1];
          data.pricelists_item = lastItem;

          if (this.contact_id !== data.pricelists_item.pricelist.contact_id) {
            data.pricelists_item = {};
            data.selling_price = 0;
          }
        } else {
          data.pricelists_item = {};
        }
      }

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
      include: {
        people: true,
        pricelist_contact: true,
        invoice_item: true,
        location: true,
        pricelist_item: {
          include: {
            inventories: {
              include: {
                catalogue: true,
              },
            },
          },
        },
      },
    });

    for (const data of get) {
      if (data.reference === "offer") {
        const FindOffer = await new ServiceOffers({ unique_id: data.reference_id }).get();
        if (FindOffer) {
          data.offer = FindOffer;
        }
      }
    }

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
    const { pricelist_item, pricelist_contact, ...pricelist } = this;
    this.version = +newVersion;

    if (!existingData) {
      if (!this.name) throw new Error(`pricelist error : name harus di isi`);
      // if (this.location_id) throw new Error(`pricelist error : location_id harus di isi`);
      if (!this.starting_date) throw new Error(`pricelist error : starting_date harus di isi`);
    }

    if (!pricelist.unique_id) {
      const generateId = await GenerateString();
      pricelist.unique_id = generateId;
    }

    const result = await tx.pricelist.upsert({
      where: {
        unique_id: pricelist.unique_id,
      },
      update: {
        ...pricelist,
        updated_at: generateDate,
        version: +newVersion,
      },
      create: {
        ...pricelist,
        created_at: generateDate,
        updated_at: generateDate,
        version: +newVersion,
      },
      include: {
        people: true,
        pricelist_contact: true,
        invoice_item: true,
        location: true,
        pricelist_item: true,
      },
    });

    if (!result) {
      throw new Error(`Failed to upsert  ${result}`);
    }

    if (pricelist_item?.length >= 1) {
      for (const data of pricelist_item) {
        data.pricelist_id = result.unique_id;
        data.created_by = pricelist.created_by;

        const item = new ServicePricelistItem(data);

        await item.upsert(tx);
        console.log(data);
      }
    }

    if (pricelist_contact?.length >= 1) {
      for (const data of pricelist_contact) {
        data.pricelist_id = result.unique_id;
        data.created_by = pricelist.created_by;

        const pricelistContact = new ServicesPricelistContact(data);
        await pricelistContact.upsert(tx);
      }
    }

    // insert log
    const dataLog = {
      dataLog: pricelist,
      reference: "pricelist",
      reference_id: result.unique_id,
      action: existingData ? "update" : "add",
      created_by: pricelist.created_by,
      version: +newVersion,
    };

    const log = await new HandleLog(dataLog);

    const insertLog = await log.create(tx.logs);

    if (!insertLog.success) {
      throw new Error(insertLog.message);
    }

    const find = await tx.pricelist.findUnique({
      where: {
        unique_id: result.unique_id,
      },
      include: {
        people: true,
        invoice_item: true,
        location: true,
        pricelist_item: {
          include: {
            inventories: {
              include: {
                catalogue: true,
              },
            },
          },
        },
        pricelist_contact: true,
      },
    });

    return {
      success: true,
      message: find,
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
        unique_id: find.unique_id,
      },
    });

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
