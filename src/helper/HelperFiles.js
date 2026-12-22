import { DeleteFiles } from "../libs/DeleteFiles";
import FilesModel from "../models/FilesModel";
import { ServicesFiles } from "../services/Files";

export const HelperInsertFiles = async (tx, files, data, reference, type) => {
  var result = [];

  if (!reference) throw new Error("insert files error : reference is required");

  if (files && files.length > 0) {
    for (const dataFIles of files) {
      const dataInsert = Object.fromEntries(
        Object.entries({
          unique_id: dataFIles.unique_id,
          reference,
          reference_id: data.unique_id,
          filename: dataFIles.filename,
          filename_original: dataFIles.originalname,
          mime_type: dataFIles.mimetype,
          type: type ?? dataFIles.type,
          image_path: "/files",
          is_deleted: dataFIles.is_deleted,
        }).filter(([_, value]) => value != null), // hapus null dan undefined
      );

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
        {
          is_deleted: false,
        },
      ],
    },
  });

  return files;
};

export const HelperDeleteFiles = async (reference, reference_id, tx) => {
  const model = tx ? tx.files : FilesModel;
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
    "comments",
    "contacts",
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

export const HelperSetupFiles = (files = [], body = {}, itemPrefixes = []) => {
  const rootFiles = [];
  // { [prefix]: [[file/meta item 0], [file/meta item 1], ...] }
  const itemFilesMap = {};
  const itemFileCount = {};

  // subkey dibuat opsional: match "prefix[0][files]" ATAU "prefix[0][files][unique_id]" dst
  const itemPatterns = itemPrefixes.map((prefix) => ({
    prefix,
    regex: new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\[(\\d+)\\]\\[files\\](?:\\[(\\w+)\\])?$`),
  }));

  // ===== 1. FILE FISIK (dari `files`, hasil multer) =====
  for (const f of files) {
    let m;

    if (f.fieldname === "files") {
      const index = rootFiles.length;
      rootFiles.push({ ...f, type: body.files?.[index]?.type || null });
      continue;
    }

    m = f.fieldname.match(/^files\[(\d+)\]$/);
    if (m) {
      const index = Number(m[1]);
      rootFiles[index] = { ...f, type: body.files?.[index]?.type || null };
      continue;
    }

    let matched = false;
    for (const { prefix, regex } of itemPatterns) {
      m = f.fieldname.match(regex);
      if (!m) continue;

      const itemIdx = Number(m[1]);
      const countKey = `${prefix}[${itemIdx}]`;

      itemFilesMap[prefix] ??= [];
      itemFilesMap[prefix][itemIdx] ??= [];
      itemFileCount[countKey] ??= 0;

      const fileIdx = itemFileCount[countKey]++;
      const filesBody = body[prefix]?.[itemIdx]?.files;
      const fileType = Array.isArray(filesBody) ? filesBody[fileIdx]?.type_file : filesBody?.type_file || null;

      itemFilesMap[prefix][itemIdx].push({ ...f, type: fileType || null });

      matched = true;
      break;
    }

    if (matched) continue;
  }

  // ===== 2. METADATA FILE LAMA (dari `body`, misal is_deleted / unique_id tanpa file baru) =====
  for (const prefix of itemPrefixes) {
    const items = body[prefix];
    if (!Array.isArray(items)) continue;

    items.forEach((item, idx) => {
      const meta = item?.files;
      if (!meta) return;

      const metaList = Array.isArray(meta) ? meta : [meta];

      metaList.forEach((m) => {
        if (!m) return;

        const isDeleted = m.is_deleted === "true" || m.is_deleted === true;

        // hanya proses kalau memang delete flag-nya true
        if (!isDeleted) return;

        itemFilesMap[prefix] ??= [];
        itemFilesMap[prefix][idx] ??= [];

        itemFilesMap[prefix][idx].push({
          isMeta: true,
          unique_id: m.unique_id ?? null,
          is_deleted: isDeleted,
        });
      });
    });
  }

  return { rootFiles, itemFilesMap };
};
