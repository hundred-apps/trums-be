import { DeleteFiles } from "../libs/DeleteFiles";
import FilesModel from "../models/FilesModel";
import { ServicesFiles } from "../services/Files";

export const HelperInsertFiles = async (tx, files, data, reference, type) => {
  var result = [];

  if (!reference) throw new Error("insert files error : reference is required");

  if (files && files.length > 0) {
    for (const dataFIles of files) {
      const dataInsert = {
        reference: reference,
        reference_id: data.unique_id,
        filename: dataFIles.filename,
        filename_original: dataFIles.originalname,
        mime_type: dataFIles.mimetype,
        type: dataFIles.type,
        image_path: "/files",
      };

      const FilesCreate = await new ServicesFiles(dataInsert).upsert(tx);
      result.push(FilesCreate);
    }
  }

  return result;
};

export const HelperGetFiles = async (reference, reference_id, tx) => {
  const model = tx ? tx.files : FilesModel;

  const files = await model.findMany({
    where: {
      AND: [
        {
          reference: reference,
        },
        {
          reference_id: reference_id,
        },
      ],
    },
  });

  return files;
};

export const HelperDeleteFiles = async (reference, reference_id) => {
  const model = FilesModel;
  if (reference === "peoples") {
    reference = "people";
  }

  const allowedEnums = [
    "people",
    "recruitments",
    "catalogues",
    "invoices",
    "transactions",
    "offers",
    "inventory_movement",
    "canvassing",
    "purchase_request",
    "inquiries",
    "purchase_order",
    "pricetag",
    "pricetag_item",
    "canvassing_item",
    "canvassing_vendor",
    "item_request",
    "inspections",
    "inspection_item",
    "maintenances",
    "inventories",
    "inventory_movement_item",
  ];

  if (allowedEnums.includes(reference)) {
    const files = await model.findMany({
      where: {
        AND: [
          {
            reference: reference,
          },
          {
            reference_id: reference_id,
          },
        ],
      },
    });

    if (files && files.length > 0) {
      for (const e of files) {
        const test = await model.delete({ where: { unique_id: e.unique_id } });
        const deleteImages = await DeleteFiles(e.filename);
      }
    }

    return files;
  }
};
