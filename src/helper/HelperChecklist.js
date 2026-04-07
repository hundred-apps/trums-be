import ChecklistModel from "../models/ChecklistModel";
import { ServicesInventories } from "../services/inventory_management/Inventories";
import { ServicesInspection } from "../services/maintenances_management/Inspection";
import { ServicesMaintenances } from "../services/maintenances_management/Maintenances";
import { HelperGetFiles } from "./HelperFiles";

export const GetReferenceChecklist = async (existingData, reference) => {
  if (existingData.reference && existingData.reference_id) {
    switch (existingData.reference) {
      case "maintenances": {
        const maintenances = new ServicesMaintenances({
          unique_id: existingData.reference_id,
        });
        const find = await maintenances.get();
        existingData.reference_data = find ?? null;
        break;
      }

      case "inspections": {
        const inspect = new ServicesInspection({
          unique_id: existingData.reference_id,
        });
        const find = await inspect.get();
        existingData.reference_data = find ?? null;
        break;
      }

      case "inventories": {
        const inventories = new ServicesInventories({
          unique_id: existingData.reference_id,
        });
        const find = await inventories.get();
        existingData.reference_data = find ?? null;
        break;
      }

      default:
        existingData.reference_data = null;
        break;
    }
  }

  return existingData;
};

export const GetManyReferenceChecklist = async (reference, existingData) => {
  if (existingData.maintenance_item && existingData.maintenance_item.length > 0) {
    for (const item of existingData.maintenance_item) {
      const findFiles = await HelperGetFiles("maintenance_item", item.unique_id);
      item.files = findFiles;
    }
  }

  if (!reference || !existingData.unique_id) {
    throw new Error("reference and reference_id are required");
  }

  const findChecklist = await ChecklistModel.findMany({
    where: {
      reference: reference,
      reference_id: existingData.unique_id,
    },
    // include: TableConfig["checklist"].includes,
  });

  existingData.checklist = findChecklist ?? [];
};
