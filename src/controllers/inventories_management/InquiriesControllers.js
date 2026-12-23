import express from "express";
import { ServicesInquiries } from "../../services/inventory_management/Inquiries";
import { VerifyToken } from "../../libs/jwt";
import ps from "../../models/PrismaModel";
import UploadFile from "../../libs/HandleUpload";
import { BaseResponse } from "../../libs/BaseRespon";
import { HelperDelete } from "../../helper/HelperDelete";
import { SendNotif } from "../../libs/handleNotification";
import { HelperSetupFiles } from "../../helper/HelperFiles";
import { sendWhatsappNotification } from "../../libs/SendNotificationWhatsapp";
import { syncToElastic } from "../../helper/SycnElasticSearch";
import InquiriesModel from "../../models/inventory_management/InquiriesModel";
import CanvassingModel from "../../models/scm/CanvassingModel";
import { DeleteFiles } from "../../libs/DeleteFiles";
import path from "path";
import ExcelJS from "exceljs";
import { ServicesCanvassing } from "../../services/scm/Canvassing";
import { ServicesCanvassingItem } from "../../services/scm/CanvassingItem";

const InquiriesControllers = express.Router();

// create
InquiriesControllers.post(`/inquiries-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  try {
    let data = req.body;
    const files = req.files || [];
    const { result_token } = req;

    // created_by
    data.created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";

    const { rootFiles, itemFilesMap } = await HelperSetupFiles(files, req.body, ["item_request"]);
    data.files = rootFiles;

    data.item_request = (data.item_request || []).map((item, i) => ({
      ...item,
      files: itemFilesMap["item_request"]?.[i] || [],
    }));

    const inquiries = new ServicesInquiries(data);

    const upsert = await ps.$transaction(
      async (tx) => {
        return await inquiries.upsert(tx, req.relation);
      },
      { timeout: 20000, maxWait: 30000 },
    );

    if (upsert.success) {
      upsert.message.requester = data.created_by;

      if (upsert.action === "add") {
        void sendWhatsappNotification("create_inquiry", upsert.message);
      } else if (upsert.action === "update") {
        void sendWhatsappNotification("edit_inquiry", upsert.message);
      }

      void syncToElastic("inquiries", upsert.action, upsert.message, {
        relatedItems: "item_request",
      });
    }

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InquiriesControllers.get(`/inquiries-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = req.query;
    // const filter = req.body;

    const data = {
      unique_id: uid,
      page,
      limit,
      // filter,
    };

    const inquiries = new ServicesInquiries(data);
    var result;

    if (uid) {
      const find = await inquiries.get(req.relation);

      if (!find) {
        await BaseResponse(res, 404, req.result_token, null, false);
        return;
      }

      // if (find.item_request) {
      //   for (const e of find.item_request) {
      //     await ProcessSync("catalogue", e.catalogue_id, e.catalogue_version, e);
      //   }
      // }

      result = find;
    } else {
      const find = await inquiries.getAll(req.relation);
      result = find;
    }

    await BaseResponse(res, 200, req.result_token, result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

InquiriesControllers.get("/inquiries-progress", VerifyToken(), async (req, res) => {
  try {
    const offset = parseInt(req.query.offset) || 0;
    const limit = parseInt(req.query.limit) || 10;

    const [inquiries, totalCount] = await Promise.all([
      InquiriesModel.findMany({
        where: {
          type: "sales_inquiry",
        },
        include: {
          item_request: true,
        },
        skip: offset,
        take: limit,
        orderBy: {
          created_at: "desc",
        },
      }),
      InquiriesModel.count({
        where: {
          type: "sales_inquiry",
        },
      }),
    ]);

    const canvassings = await CanvassingModel.findMany({
      include: {
        canvassing_item: {
          include: {
            canvassing_vendor: true,
          },
        },
      },
    });

    const result = inquiries.map((inq) => {
      // Cari canvassing berdasarkan source_document = unique_code inquiry
      const canvassing = canvassings.find((c) => c.source_document === inq.unique_code);

      const totalItem = inq.item_request.length;
      let completedItem = 0;

      if (canvassing) {
        completedItem = inq.item_request.filter((item) => {
          const canvassingItem = canvassing.canvassing_item.find((ci) => ci.catalogue_id === item.catalogue_id);

          return canvassingItem && canvassingItem.canvassing_vendor && canvassingItem.canvassing_vendor.length > 0;
        }).length;
      }

      return {
        unique_id: inq.unique_id,
        unique_code: inq.unique_code,
        status: inq.status,

        ref_code: canvassing?.unique_code ?? null,
        ref_id: canvassing?.unique_id ?? null,

        total_item: totalItem,
        completed_item: completedItem,
        progress: totalItem > 0 ? Number(((completedItem / totalItem) * 100).toFixed(2)) : 0,
      };
    });

    const extra = {
      current_page: +offset,
      total_page: Math.ceil(totalCount / limit),
      total_data: totalCount,
    };

    await BaseResponse(res, 200, req.result_token, result, "Berhasil mengambil progress canvassing", true, extra);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

InquiriesControllers.post("/import-inquiries", VerifyToken(), UploadFile.any(), async (req, res) => {
  let savedFiles = null;
  const allFiles = req.files || [];
  var imageSave = [];
  let data = req.body;
  const { result_token } = req;

  // =========================
  // Pisahkan files & excel
  // =========================
  const priceFiles = allFiles.filter((file) => file.fieldname.startsWith("files["));

  const excel = allFiles.find((file) => file.fieldname === "excel");

  savedFiles = [...priceFiles];
  if (excel) savedFiles.push(excel);

  // =========================
  // Default value
  // =========================

  // Inject ke data
  data = {
    ...data,
    files: priceFiles,
  };

  try {
    data = {
      ...data,
      created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050",
    };

    if (!excel) {
      throw new Error("No file uploaded");
    }

    const filePath = path.join(__dirname, "../../../public/files/", excel.filename);

    const requiredHeaders = ["Item", "Serial Number", "Deskripsi", "Quantity", "Unit"];

    const result = [];

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);

    // Loop semua sheet
    for (const worksheet of workbook.worksheets) {
      if (worksheet.rowCount < 2) continue;

      if (worksheet.name === "Contoh") continue;

      // ===== Ambil Header =====
      const headerRow = worksheet.getRow(1);
      const headers = headerRow.values.slice(1);

      const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));

      if (missingHeaders.length > 0) {
        throw new Error(`Sheet "${worksheet.name}" tidak memiliki header: ${missingHeaders.join(", ")}`);
      }

      // ===== Mapping header -> column index =====
      const headerMap = {};
      headers.forEach((h, i) => {
        headerMap[h] = i + 1;
      });

      // =====================================
      // AMBIL GAMBAR EMBEDDED (ROW + COLUMN)
      // =====================================
      const imageMap = {};

      worksheet.getImages().forEach((img) => {
        const row = img.range.tl.nativeRow + 1;
        const col = img.range.tl.nativeCol + 1;

        const image = workbook.getImage(img.imageId);

        if (!image || !image.buffer) return;

        if (!imageMap[row]) imageMap[row] = {};
        if (!imageMap[row][col]) imageMap[row][col] = [];

        imageMap[row][col].push(image.buffer);
      });

      // =====================================
      // LOOP ROWS
      // =====================================
      for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
        const row = worksheet.getRow(rowNumber);

        const itemCell = row.getCell(headerMap["Item"]).value;

        if (!itemCell || String(itemCell).trim() === "") {
          continue;
        }

        const SerianNumber = row.getCell(headerMap["Serial Number"]).value
          ? String(row.getCell(headerMap["Serial Number"]).value).trim()
          : null;

        const item = String(itemCell).trim();

        if (!item || String(item).trim() === "") {
          throw new Error(`item wajib di isi di ${worksheet.name}`);
        }

        const quantity = row.getCell(headerMap["Quantity"]).value
          ? String(row.getCell(headerMap["Quantity"]).value).trim()
          : null;

        if (!quantity || String(quantity).trim() === "") {
          throw new Error(`Quantity wajib di isi di ${worksheet.name}`);
        }

        const unit = row.getCell(headerMap["Unit"]).value;

        const brand = row.getCell(headerMap["Brand"]).value;

        const description = row.getCell(headerMap["Deskripsi"]).value
          ? String(row.getCell(headerMap["Deskripsi"]).value).trim()
          : null;

        let namaItem = item;

        // =====================
        // HANDLE GAMBAR
        // =====================

        let filesData = [];

        const gambarColumns = Object.keys(headerMap).filter((h) => h.toLowerCase().startsWith("gambar"));

        for (const colName of gambarColumns) {
          const colIndex = headerMap[colName];
          const cellValue = row.getCell(colIndex).value;

          let gambarList = [];

          // Link gambar
          if (cellValue) {
            if (typeof cellValue === "string") gambarList.push(cellValue);
            else if (typeof cellValue === "object") {
              if (cellValue.hyperlink) gambarList.push(cellValue.hyperlink);
              else if (cellValue.text && cellValue.text.startsWith("http")) gambarList.push(cellValue.text);
            }
          }

          // Embedded image
          if (imageMap[rowNumber] && imageMap[rowNumber][colIndex]) {
            gambarList = gambarList.concat(imageMap[rowNumber][colIndex]);
          }

          for (const gambar of gambarList) {
            const file = await handleImage(gambar);

            if (file) {
              filesData.push(file);
              imageSave.push(file);
            } else {
              throw new Error(`gagal download image '${colName}' di ${worksheet.name}`);
            }
          }
        }

        result.push({
          catalogue_name: namaItem || null,
          sn: SerianNumber || null,
          brand_name: brand || null,
          catalogue_description: description || null,
          request_qty: quantity || 0,
          remaining_qty: quantity || 0,
          unit_name: unit || null,
          ...(filesData.length && { files: filesData }),
        });
      }
    }

    if (result.length > 0) {
      data = { ...data, item_request: result };
    } else {
      throw new Error("Tidak ada data valid untuk diproses");
    }

    // console.log(JSON.stringify(data, null, 2));

    const inquiries = new ServicesInquiries(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await inquiries.upsert(tx);
      },
      {
        timeout: 180000, // 3 menit
        maxWait: 200000,
      },
    );

    if (!upsert.success) throw new Error(upsert.message);

    // res.json({
    //   success: true,
    //   // total: result.length,
    //   data: upsert.message,
    // });

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles.length > 0) {
      for (const element of savedFiles) {
        await DeleteFiles(element.filename);
      }
    }

    if (imageSave && imageSave.length > 0) {
      for (const element of imageSave) {
        await DeleteFiles(element.filename);
      }
    }

    res.status(500).json({ success: false, message: error.message });
  }
});

InquiriesControllers.get("/sync-canvassing", VerifyToken(), UploadFile.any(), async (req, res) => {
  try {
    const { result_token } = req;
    const created_by = result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050";
    const data = await req.body;

    const inquiries = new ServicesInquiries({ unique_id: data.inquiry_id });
    const find = await inquiries.get(req.relation);

    const canvassing = new ServicesCanvassing({ unique_id: data.canvassing_id });

    const findCanvassing = await canvassing.get();

    let itemInq = [];
    let itemCavs = [];

    // console.log(find.item_request);

    if (find) {
      for (const e of find.item_request) {
        itemInq.push({
          catalogue_id: e.catalogue_id,
          catalogue_name: e.catalogue_name,
          catalogue_version: e.catalogue_version,
          unit_id: e.unit_id,
          unit_name: e.unit_name,
          unit_version: e.unit_version,
          request_qty: e.request_qty,
        });
      }
    }

    if (findCanvassing) {
      for (const e of findCanvassing.canvassing_item) {
        itemCavs.push({
          catalogue_id: e.catalogue_id,
        });
      }
    }

    const canvassedIds = new Set(itemCavs.map((item) => item.catalogue_id));

    const itemNotCanvassed = itemInq
      .filter((item) => !canvassedIds.has(item.catalogue_id))
      .map((item) => ({
        canvassing_id: data.canvassing_id,
        catalogue_id: item.catalogue_id,
        catalogue_name: item.catalogue_name,
        catalogue_version: item.catalogue_version,
        unit_id: item.unit_id,
        unit_name: item.unit_name,
        unit_version: item.unit_version,
        quantity: item.request_qty,
        type_item: data.type_item ?? "request",
        created_by: created_by,
      }));

    // console.log(itemNotCanvassed);
    // console.log(itemNotCanvassed.length);

    const BATCH_SIZE = 50;

    if (itemNotCanvassed.length > 0) {
      for (let i = 0; i < itemNotCanvassed.length; i += BATCH_SIZE) {
        const batch = itemNotCanvassed.slice(i, i + BATCH_SIZE);

        await ps.$transaction(
          async (tx) => {
            for (const item of batch) {
              await new ServicesCanvassingItem(item).upsert(tx);
            }
          },
          {
            timeout: 20000,
            maxWait: 10000,
          },
        );
      }

      const refreshedCanvassing = await new ServicesCanvassing({ unique_id: data.canvassing_id }).get();
      if (refreshedCanvassing) {
        void syncToElastic("canvassing", "update", refreshedCanvassing, {
          relatedItems: [{ field: "canvassing_item", relatedItems: ["canvassing_vendor"] }],
        });
      }
    }

    await BaseResponse(res, 201, req.result_token, "berhasil", "berhasil");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// delete
InquiriesControllers.post(`/inquiries-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "inquiries", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default InquiriesControllers;
