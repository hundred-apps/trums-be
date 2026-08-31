import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { HelperDelete } from "../../helper/HelperDelete";
import { HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import { ReferenceMoveItem } from "../../helper/HelperInventoryMoveItem";
import { HelperItemRequestTrail } from "../../helper/HelperItemRequestTrail";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InventoriyMovementItemModel from "../../models/inventory_management/InventoryMovementItemModel";
import { CatalogueExample } from "../Catalogues";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesInquiries } from "./Inquiries";
import { ServicesInventories } from "./Inventories";

const model = InventoriyMovementItemModel;
const config = TableConfig["inventory_movement_item"];

export class ServicesInventoryMovementItem {
  unique_id = "";
  name = ""; // untuk catalogue name
  display_name = "";
  catalogue_id = "";
  unit_id = ""; //untuk unit di inventory
  unit_name = ""; //untuk unit di inventory
  unit_version = 0;
  location_id = ""; // untuk location di inventory
  location_name = ""; // untuk location di inventory
  movement_id = "";
  inventory_id = "";
  reference = "";
  reference_id = "";
  quantity = 0;
  cost = 0;
  selling_price = 0;
  sn = "";
  contact_id = "";
  contact_name = "";
  contact_version = 0;
  note = "";
  is_traceable = false;
  created_by = "";
  item_request_trail = [];
  files = [];
  type_file = "";
  is_deleted = false;
  category = "";
  update_inventory = true;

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

    if (!existingData) return false;

    await ReferenceMoveItem(existingData);

    const findFiles = await HelperGetFiles("inventory_movement_item", existingData.unique_id);
    existingData.files = findFiles;

    return existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: config.includes,
    });

    if (get && get.length > 0) {
      for (const item of get) {
        const findFiles = await HelperGetFiles("inventory_movement_item", item.unique_id);
        item.files = findFiles;
      }
    }

    return get;
  }

  async upsert(tx) {
    let savedFiles = [];
    try {
      const generateDate = await GenerateDate();
      const existingData = await this.get();
      const newVersion = await HandleVersion(existingData);
      let type;
      const { category, item_request_trail, files, update_inventory, type_file, ...data } = this;
      data.version = +newVersion;
      savedFiles = files;

      if (!existingData) {
        if (!data.movement_id) throw new Error(`inventory movement item error : movement_id harus di isi`);
        // if (!data.cost) throw new Error(`inventory movement item error : cost harus di isi`);
      }

      if (data.is_deleted) data.is_deleted = JSON.parse(data.is_deleted);

      if (data.is_deleted && existingData) {
        const hapusData = { unique_id: existingData.unique_id, created_by: data.created_by };
        const hapus = await HelperDelete(tx, "inventory_movement_item", hapusData, true);

        if (hapus.success) {
          return {
            success: true,
            message: hapus.message,
          };
        } else {
          throw new Error(`error delete item : ${hapus.message}`);
        }
      }

      if (data.quantity) data.quantity = +data.quantity;
      if (data.cost) data.cost = +data.cost;
      if (data.selling_price) data.selling_price = +data.selling_price;
      if (data.unit_version) data.unit_version = +data.unit_version;
      if (data.contact_version) data.contact_version = +data.contact_version;
      if (data.is_traceable) data.is_traceable = JSON.parse(data.is_traceable);

      if (!data.unique_id) {
        const generateId = await GenerateString();
        data.unique_id = generateId;
      }

      if (data.movement_id) {
        const FindMovementItem = await validateEntity(tx, "inventory_movement", data.movement_id, "inventory movement");

        // handle item request trail
        if (FindMovementItem.type) {
          type =
            FindMovementItem.type === "in"
              ? "checkin"
              : FindMovementItem.type === "out"
                ? "checkout"
                : FindMovementItem.type;
        }
      }

      if (data.inventory_id || data.catalogue_id) {
        var dataWhere;

        if (data.catalogue_id) {
          dataWhere = { catalogue_id: data.catalogue_id };
        }

        if (data.inventory_id) {
          dataWhere = { unique_id: data.inventory_id };
        }

        const FindInventory = await tx.inventories.findFirst({
          where: dataWhere,
        });

        if (FindInventory) {
          data.inventory_id = FindInventory.unique_id;
        } else {
          if (category === "goods") {
            if (data.inventory_id) {
              const FindInvetories = await validateEntity(tx, "inventories", data.inventory_id, "inventory");
              data.inventory_id = FindInvetories.unique_id;
            }
          }
        }
      }

      // contact
      let UpsertContact;
      if (data.contact_name && !data.contact_id) {
        // Buat unit baru karena hanya ada nama
        const Upsert = await new ServiceContact({
          name: data.contact_name,
        }).upsert(tx);

        UpsertContact = Upsert.message;
      } else if (data.contact_id) {
        UpsertContact = await new ServiceContact({ unique_id: data.contact_id }).get();

        if (!UpsertContact) {
          if (data.contact_name) {
            // Kalau contact_name ada, buat baru
            const Upsert = await new ServiceContact({
              unique_id: data.contact_id,
              name: data.contact_name,
              created_by: data.created_by,
            }).upsert(tx);

            UpsertContact = Upsert.message;
          } else {
            // Unit tidak ada dan nama tidak ada → error
            throw new Error(`contact dengan ID ${data.contact_id} tidak ditemukan`);
          }
        }
      }

      if (UpsertContact) {
        data.contact_name = data.contact_name ?? UpsertContact.name;
        data.contact_version = data.contact_version ?? UpsertContact.version;
      }

      const dataLocation = {
        catalogue_id: data.location_id,
        catalogue_name: data.location_name,
      };

      // location
      let UpsertLocation = await HelperCatalogue(tx, dataLocation, "place");
      delete data.location_version;

      if (UpsertLocation) {
        data.location_name = data.location_name ?? UpsertLocation.name;
      }

      // unit
      let UpsertUnit = await HelperUnit(tx, data);

      // handle inventory
      if (data.is_traceable) data.is_traceable = JSON.parse(data.is_traceable);

      // console.log(data);
      // console.log(existingData.reference_data);

      if (update_inventory) {
        const dataInventories = {
          unique_id: data.inventory_id ?? null,
          // catalogue_name: data.name,
          // location_name: data.location_name,
          // is_traceable: JSON.parse(data.is_traceable ?? "false"), // Default false jika undefined/null
          // sn: data.sn ?? null,
          quantity: data.inventory_id ? data.quantity : 0, // Jika tidak ada, default 0 (bukan null)
          // cost: data.cost ?? 0,
          // selling_price: data.selling_price ?? 0,
          // unit_name: data.unit_name ?? null,
          created_by: data.created_by,
          // contact_id: data.contact_id ?? null, // Hanya null jika undefined/null
          // contact_name: data.contact_name ?? null,
          // contact_version: data.contact_version ?? null,
          // unit_id: data.unit_id ?? null,
          // catalogue_id: data.catalogue_id ?? null,
          // location_id:
          //  data.location_id ?? null,
        };

        if (data.catalogue_id) dataInventories.catalogue_id = data.catalogue_id;
        if (data.location_id) dataInventories.location_id = data.location_id;
        if (data.unit_id) dataInventories.unit_id = data.unit_id;
        if (data.contact_version) dataInventories.contact_version = data.contact_version;
        if (data.contact_name) dataInventories.contact_name = data.contact_name;
        if (data.contact_id) dataInventories.contact_id = data.contact_id;
        if (data.unit_name) dataInventories.unit_name = data.unit_name;
        if (data.selling_price) dataInventories.selling_price = data.selling_price;
        if (data.cost) data.cost = dataInventories.cost;
        if (data.sn) data.sn = dataInventories.sn;
        if (data.is_traceable) dataInventories.is_traceable = data.is_traceable;
        if (data.location_name) dataInventories.location_name = data.location_name;
        if (data.catalogue_name) dataInventories.catalogue_name = data.catalogue_name;

        const createInventories = await new ServicesInventories(dataInventories).upsert(tx);

        // console.log(createInventories);

        data.inventory_id = createInventories.message.unique_id;
      }

      // throw new Error("stop");

      delete data.is_traceable;
      delete data.name;
      delete data.catalogue_id;
      delete data.catalogue_name;
      delete data.catalogue_version;
      delete data.location_id;
      delete data.location_name;

      // insert invetories
      const result = await tx.inventory_movement_item.upsert({
        where: {
          unique_id: data.unique_id,
        },
        update: {
          ...data,
          updated_at: generateDate,
          created_by: undefined,
        },
        create: {
          ...data,
          created_at: generateDate,
          updated_at: generateDate,
        },
      });

      if (!result) throw new Error(`Failed to upsert  ${result}`);

      // handle file
      await HelperInsertFiles(tx, files, result, "inventory_movement_item", type_file);

      // handle items request trail
      if (item_request_trail && item_request_trail?.length >= 1) {
        const upsertItemRequestTrail = await HelperItemRequestTrail(tx, item_request_trail, type, data);
      }

      // insert log
      const dataLog = {
        dataLog: data,
        reference: "inventory_movement_item",
        reference_id: result.unique_id,
        action: existingData ? "update" : "add",
        created_by: data.created_by,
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
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
      }

      throw new Error(`inventory movement item error : Failed to upsert  ${error.message}`);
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
}
