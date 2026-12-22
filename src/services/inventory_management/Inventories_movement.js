import TableConfig from "../../config/TableConfig";
import { HelperCatalogue } from "../../helper/HelperCatalogues";
import { CreateDocument } from "../../helper/HelperDocuments";
import { HelperDeleteFiles, HelperGetFiles, HelperInsertFiles } from "../../helper/HelperFiles";
import {
  calculateQuantityAdjustment,
  GetReferenceDataInventoryMove,
  RelationInventoryMovement,
} from "../../helper/HelperInventoryMovement";
import { HelperUnit } from "../../helper/HelperUnits";
import cleanObject from "../../libs/CleanObject";
import { DeleteFiles } from "../../libs/DeleteFiles";
import { GenerateDate, generatePricetagCode, GenerateString, GenerateUniqueCode } from "../../libs/HandleGenerate";
import { HandleVersion } from "../../libs/HandleVersion";
import { validateEntity } from "../../libs/ValidityEntity";
import InventoriyMovementModel from "../../models/inventory_management/InventoriesMovementModel";
import { withTransaction } from "../../models/PrismaModel";
import { HandleLog } from "../Log";
import { ServicesDeliveries } from "../scm/Deliveries";
import { ServicesInquiries } from "./Inquiries";
import { ServicesInventories } from "./Inventories";
import { ServiceInventoryMovementAddress } from "./InventoryMovementAddress";
import { ServicesInventoryMovementItem } from "./InventoryMovementItem";
import { ServiceInventoryMovementPic } from "./InventoryMovementPic";

const model = InventoriyMovementModel;
const config = TableConfig["inventory_movement"];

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
  pic_id = "";
  pic_version = 0;
  status = ""; //enum
  address_id = "";
  address_version = "";
  delivery_id = "";
  schedule_date = "";
  source_document = "";
  created_by = "";
  movement_item = [];
  movement_pic = [];
  movement_address = [];
  files = [];
  type_file = "";
  note = "";
  category = "";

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
      include: config.includes,
    });

    if (existingData) {
      await RelationInventoryMovement(existingData);

      return existingData;
    } else {
      return false;
    }
  }

  async getAll() {
    const get = await model.findMany({
      include: config.includes,
    });

    const enrichedData = [];
    for (const item of get) {
      await RelationInventoryMovement(item);

      enrichedData.push(item);
    }

    return get;
  }

  async upsert(transaction) {
    const generateDate = await GenerateDate();
    const existingData = await this.get();
    var { movement_item, movement_pic, movement_address, files, type_file, description, ...data } = await this;
    const newVersion = await HandleVersion(existingData);
    data.version = +newVersion;
    let savedFiles = files;

    if (!existingData) {
      if (!data.from_name) throw new Error(`inventory movement error : from_name harus di isi`);
      if (!data.to_name) throw new Error(`inventory movement error : to_name harus di isi`);
    }

    if (data.from_version) data.from_version = +data.from_version;
    if (data.to_version) data.to_version = +data.to_version;
    if (data.address_version) data.address_version = +data.address_version;
    if (data.schedule_date) data.schedule_date = +data.schedule_date;
    if (data.pic_version) data.pic_version = +data.pic_version;

    if (!data.unique_id) {
      const generateId = await GenerateString();
      data.unique_id = generateId;
    }

    try {
      const upsert = await withTransaction(
        transaction,
        async (tx) => {
          if (!data.unique_code && !existingData.unique_code) {
            const Ucode = await generatePricetagCode(tx.inventory_movement, `INV_MVN/TMP`.toUpperCase());
            data.unique_code = Ucode;
          }

          if (data.reference_to === "catalogue") {
            const dataLocation = {
              catalogue_id: data.to ?? "",
              catalogue_name: data.to_name ?? "",
              created_by: data.created_by,
            };

            const upsertLocation = await HelperCatalogue(tx, dataLocation, "place");

            data.to = data.to ?? upsertLocation.unique_id;
            data.to_name = data.to_name ?? upsertLocation.name;
            data.to_version = data.to_version ? +data.to_version : upsertLocation.version;
          }

          if (data.address_id && !existingData) {
            const find = await validateEntity(tx, "address", data.address_id, "address");
            data.address_version = data.address_version ?? find.version;
          }

          if (data.pic_id && !existingData) {
            const find = await validateEntity(tx, "contacts", data.pic_id, "pic");
            data.pic_version = data.pic_version ?? find.version;
          }

          let UpsertUnit = await HelperUnit(tx, data);

          // insert invetorie movement
          const result = await tx.inventory_movement.upsert({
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

          if (!result) {
            throw new Error(`Failed to upsert  ${result}`);
          }

          // handle inquiry
          if (data.reference === "inquiry") {
            const dataInq = {
              unique_id: data.reference_id,
              status: data.status,
            };

            const inq = await new ServicesInquiries(dataInq).upsert(tx);
          }

          // handle file
          await HelperInsertFiles(tx, files, result, "inventory_movement", type_file);

          if (movement_item.length === 0) {
            if (existingData && existingData.inventory_movement_item) {
              movement_item = existingData.inventory_movement_item;
            }
          }

          // console.log("movement : ", data);
          // console.log("movement item : ", movement_item);

          // update inventory_movement_item dan quantity
          if (movement_item) {
            const itemsToProcess = movement_item || existingData.inventory_movement_item;
            const isStatusUpdate = !movement_item && (data.status === "delivery" || data.status === "done");

            for (const e of itemsToProcess) {
              e.category = data.category;
              e.movement_id = data.unique_id;
              e.created_by = data.created_by;
              e.quantity = e.quantity || 0;

              if (!e.inventory_id && data.type === "in") {
                e.location_id = data.to;
                e.location_name = data.to_name;
              }

              if (data.reference_to === "catalogue") {
                e.location_name = data.to_name;
              }

              if (data.reference_to === "contact") {
                e.contact_id = data.to || "";
                e.contact_name = data.to_name || "";
                e.contact_version = data.to_version || "";
              }

              if (data.type === "out" && e.quantity === 0) {
                throw new Error(`inventory movement item error : quantity harus lebih dari 0`);
              }

              delete e.inventory;
              delete e.invoice_items;
              delete e.reference_data;

              const InvenMoveItem = await new ServicesInventoryMovementItem(e);

              const findMoveItem = await InvenMoveItem.get();

              // var cekInventory = false;

              if (e.inventory_id) {
                const findInventories = await new ServicesInventories({ unique_id: e.inventory_id }).get(tx);

                if (findInventories) e.inventory_id = await findInventories.unique_id;
              } else {
                if (e.catalogue_id && data.to) {
                  const findInventories = await tx.inventories.findFirst({
                    where: {
                      AND: [
                        {
                          catalogue_id: e.catalogue_id,
                        },
                        {
                          location_id: data.to,
                        },
                      ],
                    },
                  });

                  if (findInventories) e.inventory_id = await findInventories.unique_id;
                }
              }

              // !findMoveItem || (findMoveItem && findMoveItem.quantity !== +e.quantity)

              // if (!cekInventory) {
              // Update quantity inventory for delivery/done status
              // if (data.status === "delivery" || data.status === "done") {
              const inventoryData = {
                created_by: data.created_by,
              };

              // if (e.inventory_id) inventoryData.unique_id = e.inventory_id;
              if (e.contact_id) inventoryData.contact_id = e.contact_id;
              if (e.contact_name) inventoryData.contact_name = e.contact_name;
              if (e.contact_version) inventoryData.contact_version = +e.contact_version;

              if (e.unit_id) inventoryData.unit_id = e.unit_id;
              if (e.unit_name) inventoryData.unit_name = e.unit_name;
              if (e.unit_version) inventoryData.unit_version = +e.unit_version;

              if (e.catalogue_id) inventoryData.catalogue_id = e.catalogue_id;
              if (e.catalogue_name) inventoryData.catalogue_name = e.name;
              if (data.type === "in") {
                if (data.to) inventoryData.location_id = data.to;
                if (data.to_name) inventoryData.location_name = data.to_name;
              }

              // console.log(data);

              // if (data.reference_from === "contact") {
              //   if (data.from) inventoryData.contact_id = data.from;
              //   if (data.from_name) inventoryData.contact_name = data.from_name;
              //   if (data.from_version) inventoryData.contact_version = data.from_version;
              // }

              if (e.inventory_id) inventoryData.unique_id = InvenMoveItem.inventory_id || e.inventory_id;
              const inventoryType = data.type ?? existingData.type;

              const quantityAdjustment = await calculateQuantityAdjustment({
                existingData,
                data,
                e,
                findMoveItem,
              });

              const effectiveCategory = data.category ?? existingData.category;
              const effectiveType = data.type ?? existingData.type;

              const doneStatusList = ["done", "delivery"];
              const pendingStatusList = ["draft", "waiting", "ready"];

              const currentStatus = existingData?.status?.toLowerCase().trim();
              const newStatus = data?.status?.toLowerCase().trim();

              e.update_inventory =
                currentStatus !== newStatus &&
                ((!doneStatusList.includes(currentStatus) && doneStatusList.includes(newStatus)) ||
                  (doneStatusList.includes(currentStatus) && !doneStatusList.includes(newStatus)));

              if (effectiveCategory === "goods") {
                // if (
                //   // (effectiveType === "out" && (data.status === "delivery" || data.status === "done")) ||
                //   // (effectiveType === "in" && data.status === "done")
                //   // e.update_inventory
                // ) {
                inventoryData.quantity = quantityAdjustment;
                inventoryData.type = inventoryType;

                // console.log("movement : ", data);
                // console.log("movement item : ", e);
                // console.log("inventory : ", inventoryData);

                const Inventories = await new ServicesInventories(inventoryData);
                const updateInventories = await Inventories.upsert(tx, inventoryType);

                console.log("inventory : ", updateInventories);

                if (!updateInventories) {
                  throw new Error(`Failed to update inventories ${result}`);
                } else {
                  e.update_inventory = false;
                }
              } else {
                e.update_inventory = false;
              }

              // }
              // }
              // } else {
              //   e.update_inventory = false;
              // }

              const CreateInvenMoveItem = await new ServicesInventoryMovementItem(e);

              const upsert = await CreateInvenMoveItem.upsert(tx);

              // throw new Error("stopp");

              if (!upsert.success) throw new Error(`Failed to inventory movement item ${result}`);
            }
          }

          if (movement_pic && movement_pic?.length > 0) {
            for (const pic of movement_pic) {
              pic.inventory_movement_id = result.unique_id;
              pic.created_by = data.created_by;

              const UpsertPic = await new ServiceInventoryMovementPic(pic).upsert(tx);

              if (!UpsertPic.success) throw new Error(`movement pic error ${UpsertPic.message}`);
            }
          }

          if (movement_address && movement_address?.length > 0) {
            for (const address of movement_address) {
              address.inventory_movement_id = result.unique_id;
              address.created_by = data.created_by;

              const UpsertAddress = await new ServiceInventoryMovementAddress(address).upsert(tx);

              if (!UpsertAddress.success) throw new Error(`movement pic error ${UpsertAddress.message}`);
            }
          }

          // upsert delivery
          if (data.status === "delivery") {
            const dataDelivery = {
              reference_from: result.reference_from,
              reference_to: result.reference_to,
              to: result.to,
              to_name: result.to_name,
              to_version: +result.to_version,
              address_id: result.address_id,
              address_version: +result.address_version,
              status: "progress",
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
            include: config.includes,
          });

          const findFiles = await HelperGetFiles("inventory_movement", find.unique_id, tx);
          find.files = findFiles;

          await CreateDocument(tx, "do", data.unique_id, data.created_by);

          // throw new Error("stop");

          return find;
        },
        {
          timeout: 15000,
        },
      );

      let notification = false;

      await GetReferenceDataInventoryMove(upsert);

      if (upsert.type === "out" && upsert?.reference_data?.reference === "so") {
        const isCreate = existingData === false;
        const isDeliveryToDone = !isCreate && (this.status === "delivery" || this.status === "done");

        if (isCreate && (this.status === "done" || this.status === "delivery")) {
          // record baru langsung done/delivery -> selalu notif
          notification = true;
        } else if (isDeliveryToDone) {
          const hasItemWithoutInvoice = upsert.inventory_movement_item?.some(
            (item) => !item.invoice_items || item.invoice_items.length === 0,
          );

          if (hasItemWithoutInvoice) {
            notification = true;
          }
        }
      } else if (upsert.type === "in" && upsert?.reference_data?.reference === "po" && upsert.status === "done") {
        notification = "request_bill";
      }

      return {
        success: true,
        message: upsert,
        notification,
      };
    } catch (error) {
      if (savedFiles && savedFiles?.length >= 1) {
        for (const filePath of savedFiles) {
          await DeleteFiles(filePath.filename);
        }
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

    const hapus = await model.delete({
      where: {
        unique_id: this.unique_id,
      },
    });

    const DeleteFiles = await HelperDeleteFiles("inventory_movement", find.unique_id);

    return {
      success: true,
      message: "berhasil hapus",
    };
  }
}
