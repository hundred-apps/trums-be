import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import ps from "../../models/PrismaModel";
import { CatalogueExample } from "../Catalogues";
import { ServiceContact } from "../Contact";
import { HandleLog } from "../Log";
import { ServicesPricelist } from "../sales/Pricelist";
import { ServicePricelistItem } from "../sales/PricelistItem";
import { ServicesDeliveries } from "../scm/Deliveries";
import { ServicesFilesInventoryMovement } from "./FilesInventoryMovement";
import { ServicesInquiries } from "./Inquiries";
import { ServicesInventories } from "./Inventories";
import { ServicesInventoryMovementItem } from "./InventoryMovementItem";

const model = InventoriyMovementModel;

export class ServicesInventoryMovement {
  unique_id = "";
  unique_code = "";
  type = ""; //enum
  reference = ""; //enum
  reference_id = "";
  reference_from = ""; //enum
  from = "";
  from_name = "";
  from_version = "";
  reference_to = ""; //enum
  to = "";
  to_name = "";
  to_version = "";
  status = ""; //enum
  address_id = "";
  address_version = "";
  delivery_id = "";
  schedule_date = "";
  source_document = "";
  created_by = "";
  movement_item = [];
  files = [];
  note = "";

  constructor(data) {
    if (data !== null && data !== undefined) {
      const cleanData = cleanObject(data);
      this.#set(cleanData);
    }
  }

  #set(data) {
    // Hapus properti yang tidak ada di data
    Object.keys(this).forEach((key) => {
      if (!(key in data)) {
        delete this[key];
      }
    });

    // Salin properti dari data ke instance, dan hapus jika null atau ""
    Object.keys(data).forEach((key) => {
      if (data[key] === null || data[key] === "") {
        delete this[key]; // Hapus jika null atau string kosong
      } else {
        this[key] = data[key]; // Assign nilai yang valid
      }
    });
  }

  async get() {
    if (!this.unique_id) {
      return false;
    }

    const existingData = await model.findUnique({
      where: { unique_id: this.unique_id },
      include: {
        address: true,
        delivery: true,
        inventory_movement_item: {
          include: {
            inventory: {
              include: {
                catalogue: true,
              },
            },
          },
        },
        files: true,
      },
    });

    if (existingData.reference_to) {
      if (existingData.reference_to === "catalogue") {
        if (existingData.to) {
          const catalogue = new CatalogueExample({ unique_id: existingData.to });
          const findCatalogue = await catalogue.get();

          if (findCatalogue) existingData.catalogue = findCatalogue;
        }
      } else if (existingData.reference_to === "contact") {
        if (existingData.to) {
          const Contact = new ServiceContact({ unique_id: existingData.to });
          const findContact = await Contact.get();

          if (findContact) existingData.catalogue = findContact;
          existingData.contact = findContact;
        }
      }
    }

    if (existingData.reference_from) {
      if (existingData.reference_from === "catalogue") {
        if (existingData.from) {
          const catalogue = new CatalogueExample({ unique_id: existingData.from });
          const findCatalogue = await catalogue.get();

          if (findCatalogue) existingData.catalogue = findCatalogue;
          existingData.catalogue = findCatalogue;
        }
      } else if (existingData.reference_from === "contact") {
        if (existingData.from) {
          const Contact = new ServiceContact({ unique_id: existingData.from });
          const findContact = await Contact.get();

          if (findContact) existingData.catalogue = findContact;
          existingData.contact = findContact;
        }
      }
    }

    return !existingData ? false : existingData;
  }

  async getAll() {
    const get = await model.findMany({
      include: {
        inventory_movement_item: {
          include: {
            inventory: {
              include: {
                catalogue: true,
              },
            },
          },
        },
        files: true,
      },
    });

    return get;
  }

  async upsert() {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    const { movement_item, files, description, ...data } = await this;
    const newVersion = await HandleVersion(existingData);
    data.version = +newVersion;
    let savedFiles = [];

    if (!existingData) {
      if (!data.from_name) throw new Error(`inventory movement error : from_name harus di isi`);
      if (!data.to_name) throw new Error(`inventory movement error : to_name harus di isi`);
    }

    if (data.from_version) data.from_version = +data.from_version;
    if (data.to_version) data.to_version = +data.to_version;
    if (data.address_version) data.address_version = +data.address_version;
    if (data.schedule_date) data.schedule_date = +data.schedule_date;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    if (!data.unique_code && !existingData.unique_code) {
      const Ucode = await GenerateUniqueCode("INVENTORY MOVEMENT");
      data.unique_code = Ucode;
    }

    try {
      const upsert = await ps.$transaction(async (tx) => {
        // insert invetories
        const result = await tx.inventory_movement.upsert({
          where: {
            unique_id: data.unique_id,
          },
          update: {
            ...data,
            updated_at: generateDate,
          },
          create: {
            ...data,
            created_at: generateDate,
            updated_at: generateDate,
          },
        });

        if (!result) {
          throw new Error(`Failed to upsert  ${result}`);
        }

        if (data.reference === "inquiry") {
          const dataInq = {
            unique_id: data.reference_id,
            status: data.status,
          };

          const inq = await new ServicesInquiries(dataInq);
          await inq.upsert(tx);
        }

        // handle files
        if (files?.length >= 1) {
          for (const dataFIles of files) {
            const dataFiles = {
              inventory_movement_id: result.unique_id,
              filename: dataFIles.filename,
              filename_original: dataFIles.originalname,
              mime_type: dataFIles.mimetype,
              image_path: "/files",
            };

            // simpan path untuk rollback jika error
            savedFiles.push(dataFIles);

            const FilesInvenMove = new ServicesFilesInventoryMovement(dataFiles);
            await FilesInvenMove.upsert(tx);
          }
        }

        // update inventory_movement_item dan quantity
        if (movement_item) {
          const itemsToProcess = movement_item || existingData.inventory_movement_item;
          const isStatusUpdate = !movement_item && (data.status === "delivery" || data.status === "done");

          for (const e of itemsToProcess) {
            e.movement_id = data.unique_id;
            e.created_by = data.created_by;
            e.quantity = e.quantity || 0;
            if (!e.inventory_id && data.type === "in" && data.status === "done") {
              e.location_id = data.to;
              e.location_name = data.to_name;
            }

            if (data.reference_to === "catalogue") e.location_name = data.to_name;

            const inven_movement_item = await new ServicesInventoryMovementItem(e);
            const updateInvenMoveItem = await inven_movement_item.upsert(tx);

            if (!updateInvenMoveItem) {
              throw new Error(`Failed to update inventories ${result}`);
            }

            // handle upsert new pricelist
            if (data.reference_to === "contact") {
              // Cari pricelist berdasarkan contact_id dan location_id
              const pricelist = await tx.pricelist.findFirst({
                where: {
                  // contact_id: data.to,
                  location_id: data.from,
                },
              });

              // Cari item pricelist berdasarkan inventory_id
              const pricelistItemService = new ServicePricelistItem({ inventory_id: e.inventory_id });
              const FindPricelistItem = await pricelistItemService.getInventoryId();

              if (pricelist && FindPricelistItem) {
                // Jika pricelist dan item ada, update item tersebut
                const updateData = {
                  unique_id: FindPricelistItem.unique_id,
                  selling_price: e.selling_price,
                  created_by: data.created_by,
                };
                await new ServicePricelistItem(updateData).upsert();
              } else {
                // Jika tidak ada, buat pricelist baru
                const newPricelistData = {
                  location_id: data.to,
                  location_version: +data.to_version,
                  // contact_id: data.from,
                  // contact_version: +data.from_version,
                  // contact_name: data.from_name,
                  name: `Pricelist ${this.from_name}-${this.to_name}`,
                  created_by: data.created_by,
                  starting_date: generateDate,
                  pricelist_item: [
                    {
                      inventory_id: e.inventory_id,
                      inventory_version: +e.inventory_version || 1,
                      selling_price: +e.selling_price || 0,
                      stok: +e.quantity || 0,
                    },
                  ],
                };

                await new ServicesPricelist(newPricelistData).upsert(tx);
              }
            }

            // Update quantity inventory for delivery/done status
            if (data.status === "delivery" || data.status === "done") {
              const inventoryData = {
                quantity: e.quantity,
                created_by: data.created_by,
              };

              if (e.contact_id) inventoryData.contact_id = e.contact_id;
              if (e.contact_name) inventoryData.contact_name = e.contact_name;
              if (e.contact_version) inventoryData.contact_version = e.contact_version;

              if (e.inventory_id) inventoryData.unique_id = e.inventory_id;
              const inventoryType = isStatusUpdate ? data.type || existingData.type : data.type;

              const Inventories = await new ServicesInventories(inventoryData);
              const findInventory = await Inventories.get();

              if (findInventory) {
                const updateInventories = await Inventories.update_quantity(tx, inventoryType);

                if (!updateInventories) {
                  throw new Error(`Failed to update inventories ${result}`);
                }
              }
            }
          }
        }

        // upsert delivery
        if (data.status === "delivery") {
          const dataDelivery = {
            to: result.to,
            to_name: result.to_name,
            to_version: +result.to_version,
            address_id: result.address_id,
            address_version: +result.address_version,
            status: "proses",
            scheduled_date: +result.schedule_date,
            created_by: result.created_by,
            delivery_items: [
              {
                description: description,
                quantity: movement_item?.length,
              },
            ],
          };

          const delivery = await new ServicesDeliveries(dataDelivery);
          const upsertDelivery = await delivery.upsert(tx);

          await tx.inventory_movement.update({
            where: {
              unique_id: result.unique_id,
            },
            data: {
              delivery_id: await upsertDelivery.message.unique_id,
            },
          });

          data.delivery_id = await upsertDelivery.message.unique_id;
        }

        // insert log
        const dataLog = {
          dataLog: data,
          reference: "inventory_movement",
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

        const find = await tx.inventory_movement.findUnique({
          where: {
            unique_id: data.unique_id,
          },
          include: {
            inventory_movement_item: {
              include: {
                inventory: {
                  include: {
                    catalogue: true,
                  },
                },
              },
            },
            files: true,
          },
        });

        return find;
      });

      return {
        success: true,
        message: upsert,
      };
    } catch (error) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }

      throw new Error(`${error}`);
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

    if (find.files?.length >= 1) {
      for (const dataFindFiles of find.files) {
        const FilesInventoryMovement = new ServicesFilesInventoryMovement({ unique_id: dataFindFiles.unique_id });
        await FilesInventoryMovement.delete();
      }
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
