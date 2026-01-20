import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagItem } from "../services/PricetagItem";
import PriceTagItemModel from "../models/PriceTagItemModel";
import cleanObject from "../libs/CleanObject";
import TableConfig from "../config/TableConfig";
import { handleKeyword } from "../libs/HandleColumnSearch";
import { HelperGetFiles } from "../helper/HelperFiles";
import { BaseResponse } from "../libs/BaseRespon";
import UploadFile from "../libs/HandleUpload";
import { DeleteFiles } from "../libs/DeleteFiles";
import XLSX from "xlsx";
import path from "path";

const PricetagItemControllers = express.Router();
const config = TableConfig["pricetag_item"];

// create
PricetagItemControllers.post(`/pricetag-item-create`, UploadFile.any("files"), VerifyToken(), async (req, res) => {
  let savedFiles = [];
  const files = await req.files;
  const { result_token } = await req;

  savedFiles = files;

  try {
    var data = await req.body;

    data = { ...data, created_by: result_token?.unique_id || "52c4608c2f126708211b9e0a60eaf050" };
    if (files) data = { ...data, files: files };

    const PricetagItem = await new ServicePricetagItem(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await PricetagItem.upsert(tx);
      },
      {
        timeout: 180000, // 3 menit
        maxWait: 200000,
      },
    );

    await BaseResponse(res, 201, req.result_token, upsert.message);
  } catch (error) {
    if (savedFiles && savedFiles?.length >= 1) {
      for (const filePath of savedFiles) {
        await DeleteFiles(filePath.filename);
      }
    }

    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// read
PricetagItemControllers.post(`/pricetag-item-read/:uid?`, VerifyToken(), async (req, res) => {
  try {
    const { type = "single" } = req.body;
    const { offset = 1, limit = 10 } = req.body;

    const { uid } = req.params;
    const data = req.body;

    let result;

    if (uid) {
      result = await new ServicePricetagItem({ unique_id: uid }).get();

      await BaseResponse(res, 200, req.result_token, result, "berhasil");
    } else {
      const cleanData = await cleanObject(data);

      // Convert to numbers and validate
      const pageNumber = parseInt(offset, 10);
      const limitNumber = parseInt(limit, 10);

      if (!cleanData.type) cleanData.type = "single";
      if (cleanData.quantity === 0) delete cleanData.quantity;
      if (cleanData.contact?.length === 0) delete cleanData.contact;
      if (cleanData.location?.length === 0) delete cleanData.location;
      if (cleanData.owner_id?.length === 0) delete cleanData.owner_id;

      if (cleanData.type !== "single" && cleanData.type !== "multi") {
        return await BaseResponse(res, 403, req.result_token, false, "type must single or multi", false);
      }

      const allValues = [...(cleanData.location ?? []), ...(cleanData.contact ?? [])];

      let pricetagConditions = {};

      // Owner ID
      if (cleanData.owner_id && cleanData.owner_id.length > 0) {
        pricetagConditions.owner_id = Array.isArray(cleanData.owner_id)
          ? { in: cleanData.owner_id }
          : cleanData.owner_id;
      }

      // category pricetag
      if (cleanData.category && cleanData.category.length > 0) {
        pricetagConditions.category = Array.isArray(cleanData.category)
          ? { in: cleanData.category }
          : cleanData.category;
      }

      // pricetag_type (type in or out)
      if (cleanData.pricetag_type && cleanData.pricetag_type.length > 0) {
        pricetagConditions.type = Array.isArray(cleanData.pricetag_type)
          ? { in: cleanData.pricetag_type }
          : cleanData.pricetag_type;
      }

      // Date range
      if (cleanData.date) {
        pricetagConditions.start_date = { lte: cleanData.date };
        pricetagConditions.end_date = { gte: cleanData.date };
      }

      // Location + Contact conditions
      if (allValues.length > 0) {
        pricetagConditions.pricetag_condition = {
          some: {
            value: { in: allValues },
          },
        };
      }

      let orConditions = [];

      if (data.keyword) {
        orConditions = handleKeyword(config.searchFields, data.keyword);
      }

      const items = await PriceTagItemModel.findMany({
        where: {
          ...(cleanData.catalogue_id && { catalogue_id: data.catalogue_id }),
          pricetag: pricetagConditions,
          ...(orConditions.length > 0 && { OR: orConditions }), // masukkan OR kalau ada keyword
        },
        include: config.includes,
      });

      delete cleanData.catalogue_id;

      // Operator functions
      const operatorFunctions = {
        is_equal: (a, b) => a == b,
        greater_than: (a, b) => a >= b,
        less_than: (a, b) => a <= b,
        is_not: (a, b) => a != b,
      };

      let bestMatch = [];

      for (const item of items) {
        const conditions = item.pricetag.pricetag_condition;

        // Cek apakah cleanData hanya memiliki quantity
        const onlyHasQuantity = cleanData.quantity && !cleanData.location && !cleanData.contact;

        if (onlyHasQuantity) {
          // Hanya cek kondisi quantity saja
          const quantityCondition = conditions.find((cond) => cond.variable_pricetag?.name === "item_quantity");

          if (quantityCondition) {
            const operation = quantityCondition.operation_pricetag?.name;
            const value = quantityCondition.value;

            const conditionResult = operatorFunctions[operation]?.(cleanData.quantity, value);
            const finalResult = operation === "is_not" ? !conditionResult : conditionResult;

            if (finalResult) {
              bestMatch.push({ item, trueCount: 1 });
            }
          } else {
            // Jika tidak ada kondisi quantity, masukkan semua
            bestMatch.push({ item, trueCount: 0 });
          }
        } else {
          // Logika normal untuk data yang lengkap
          let trueConditionCount = 0;
          let skipItem = false;

          for (const dbCond of conditions) {
            const operation = dbCond.operation_pricetag?.name;
            const variable = dbCond.variable_pricetag?.name;
            const value = dbCond.value;

            let inputValues = [];

            if (variable === "item_quantity" && cleanData.quantity) {
              inputValues = [cleanData.quantity];
            } else if (variable === "location" && cleanData.location) {
              inputValues = Array.isArray(cleanData.location) ? cleanData.location : [cleanData.location];
            } else if (variable === "contact" && cleanData.contact) {
              inputValues = Array.isArray(cleanData.contact) ? cleanData.contact : [cleanData.contact];
            }

            if (inputValues.length > 0) {
              let conditionResult = inputValues.some((input) => operatorFunctions[operation]?.(input, value));

              if (operation === "is_not") {
                conditionResult = !conditionResult;
              }

              if (variable === "item_quantity" && cleanData.quantity) {
                if (!conditionResult) {
                  skipItem = true;
                  break;
                }
              } else if (conditionResult) {
                trueConditionCount++;
              }
            }
          }

          if (!skipItem && trueConditionCount > 0) {
            bestMatch.push({ item, trueCount: trueConditionCount });
          }
        }
      }

      // Pilih best match
      let result = [];
      if (bestMatch.length > 0) {
        if (type === "single") {
          // Ambil hanya yang terbaik
          bestMatch.sort((a, b) => b.trueCount - a.trueCount);
          result = bestMatch[0].item;
        } else {
          // Ambil semua hasil yang cocok
          result = bestMatch.map((match) => match.item);
        }
      } else {
        result = [];
      }

      // Cek apakah semua allValues ada di pricetag_condition
      const checkValuesExist = (data, valueArray) => {
        if (!data) return false;

        if (Array.isArray(data)) {
          // Kalau data array (multi)
          return data.some((item) => {
            const pricetagValues = item?.pricetag?.pricetag_condition.map((c) => c.value) || [];
            return valueArray.every((val) => pricetagValues.includes(val));
          });
        } else {
          // Kalau data object tunggal (single)
          const pricetagValues = data?.pricetag?.pricetag_condition.map((c) => c.value) || [];
          return valueArray.every((val) => pricetagValues.includes(val));
        }
      };

      if (!result || (Array.isArray(result) && result.length === 0) || !checkValuesExist(result, allValues)) {
        return await BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
      }

      // Apply pagination only for multi type
      let paginatedResult = result;
      let paginationInfo = {};

      if (cleanData.type === "multi" && Array.isArray(result)) {
        const totalItems = result.length;
        const totalPages = Math.ceil(totalItems / limitNumber);
        const startIndex = (pageNumber - 1) * limitNumber;
        const endIndex = startIndex + limitNumber;

        for (const e of result) {
          const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
          e.files = findFiles;

          if (e.pricetag) {
            const findFiles = await HelperGetFiles("pricetag", e.pricetag.unique_id);
            e.pricetag.files = findFiles;
          }
        }

        paginatedResult = result.slice(startIndex, endIndex);

        paginationInfo = {
          current_page: pageNumber,
          total_page: totalPages,
          total_data: totalItems,
        };
      } else {
        for (const e of paginatedResult) {
          const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
          e.files = findFiles;
        }

        if (paginatedResult.pricetag) {
          const findFiles = await HelperGetFiles("pricetag", paginatedResult.pricetag.unique_id);
          paginatedResult.pricetag.files = findFiles;
        }
      }

      const extra = {
        ...(cleanData.type === "multi" && paginationInfo),
        // data: paginatedResult,
      };

      return await BaseResponse(res, 200, req.result_token, paginatedResult, "berhasil", true, extra);
    }
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// create
PricetagItemControllers.post(`/import-pricetag`, UploadFile.single("file"), VerifyToken(), async (req, res) => {
  let savedFiles = [];
  const files = await req.file;
  const { result_token } = await req;

  savedFiles = files;

  try {
    // Extract dan process Excel file
    if (!files) {
      return res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
    }

    // Baca Excel file
    const workbook = XLSX.readFile(path.join(__dirname, "../../public/files/", files.filename));
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    // Fungsi untuk apply discount dengan parameter fleksibel
    const applyDiscount = (price, discountPercentage = 0) => {
      if (discountPercentage <= 0) return price;
      if (discountPercentage >= 100) return 0;

      const discount = price * (discountPercentage / 100);
      return Math.round((price - discount) * 100) / 100; // Pembulatan 2 decimal
    };

    // Konfigurasi discount
    const DISCOUNT_PERCENTAGE = 30;

    // Transform data dengan discount
    const transformedData = jsonData.map((row) => {
      const catalogueSn = String(row["NO PARTS"] || "").trim();
      const substitution = String(row["SUBTITUSI"] || "").trim();
      const originalPrice = parseFloat(row["Pricelist"] || 0);
      const discountedPrice = applyDiscount(originalPrice, DISCOUNT_PERCENTAGE);

      return {
        tag_id: "offer-hino-001",
        catalogue_brand_id: "e823710a7619d04745d523e89be10fd2",
        catalogue_name: String(row["NAMA PARTS"] || "").trim(),
        catalogue_sn: catalogueSn,
        price: discountedPrice,
        ...(substitution &&
          substitution !== catalogueSn && {
            catalogue_substitutions_id: substitution,
          }),
        created_by: result_token?.unique_id,
      };
    });

    // console.log(`Total data yang akan diproses: ${transformedData.length}`);

    // Fungsi untuk membagi array menjadi chunks
    const chunkArray = (array, chunkSize) => {
      const chunks = [];
      for (let i = 0; i < array.length; i += chunkSize) {
        chunks.push(array.slice(i, i + chunkSize));
      }
      return chunks;
    };

    // Fungsi untuk proses upsert per item dalam batch
    const batchUpsertSequential = async (data, chunkSize = 50) => {
      const chunks = chunkArray(data, chunkSize);
      const results = [];
      let successCount = 0;
      let errorCount = 0;
      let failedItems = [];

      // console.log(`Memulai proses ${data.length} data dalam ${chunks.length} batch...`);

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        // console.log(`Processing batch ${i + 1}/${chunks.length} (${chunk.length} items)`);

        const batchResults = [];

        // Process items sequentially dalam batch
        for (let j = 0; j < chunk.length; j++) {
          const item = chunk[j];
          const position = i * chunkSize + j + 1;

          try {
            // Proses satu item per satu
            const PricetagItem = await new ServicePricetagItem(item);
            const result = await ps.$transaction(
              async (tx) => {
                return await PricetagItem.upsert(tx);
              },
              {
                timeout: 30000, // Timeout 30 detik per item
                maxWait: 60000,
              },
            );

            successCount++;
            batchResults.push({
              status: "success",
              position: position,
              result: result,
            });

            // console.log(`  ✓ Item ${position}: ${item.catalogue_sn} berhasil`);
          } catch (itemError) {
            errorCount++;
            batchResults.push({
              status: "error",
              position: position,
              error: itemError.message,
            });

            failedItems.push({
              position: position,
              catalogue_sn: item.catalogue_sn,
              catalogue_name: item.catalogue_name,
              price: item.price,
              error: itemError.message,
            });

            // console.log(`  ✗ Item ${position}: ${item.catalogue_sn} gagal - ${itemError.message}`);
          }

          // Beri jeda kecil antara item untuk menghindari overload
          if (j < chunk.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        }

        results.push({
          batch: i + 1,
          success: batchResults.filter((r) => r.status === "success").length,
          failed: batchResults.filter((r) => r.status === "error").length,
          total: chunk.length,
        });

        // console.log(
        //   // `✓ Batch ${i + 1} selesai: ${batchResults.filter((r) => r.status === "success").length} sukses, ${batchResults.filter((r) => r.status === "error").length} gagal`,
        // );

        // Beri jeda lebih panjang antara batch
        if (i < chunks.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }

      return {
        total: data.length,
        success: successCount,
        failed: errorCount,
        batches: chunks.length,
        failed_items: failedItems,
        results: results,
      };
    };

    // Eksekusi batch processing
    const BATCH_SIZE = 100; // 100 item per batch (sesuaikan dengan kebutuhan)
    const batchResult = await batchUpsertSequential(transformedData, BATCH_SIZE);

    // console.log("Batch processing completed:");
    // console.log(`Success: ${batchResult.success} data`);
    // console.log(`Failed: ${batchResult.failed} data`);
    // console.log(`Total batches: ${batchResult.batches}`);

    // Jika ada data yang gagal, tampilkan detail
    if (batchResult.failed_items.length > 0) {
      // console.log(`\nData yang gagal (${batchResult.failed_items.length} items):`);
      batchResult.failed_items.slice(0, 10).forEach((item) => {
        // console.log(`  - ${item.position}. ${item.catalogue_sn}: ${item.error}`);
      });
      if (batchResult.failed_items.length > 10) {
        // console.log(`  ... dan ${batchResult.failed_items.length - 10} lainnya`);
      }
    }

    // Bersihkan data dari memory
    transformedData.length = 0;

    // Hapus file setelah berhasil diproses
    if (savedFiles && savedFiles.filename) {
      await DeleteFiles(savedFiles.filename);
    }

    // Siapkan response message
    let responseMessage = `Import selesai! ${batchResult.success} data berhasil diproses`;

    if (batchResult.failed > 0) {
      responseMessage += `, ${batchResult.failed} data gagal`;
    }

    // Kirim response
    await BaseResponse(res, 201, req.result_token, {
      message: responseMessage,
      summary: {
        total_data: batchResult.total,
        success_count: batchResult.success,
        failed_count: batchResult.failed,
        total_batches: batchResult.batches,
        batch_size: BATCH_SIZE,
        failed_items_count: batchResult.failed_items.length,
        failed_items_sample: batchResult.failed_items.length > 0 ? batchResult.failed_items.slice(0, 5) : [],
      },
    });
  } catch (error) {
    console.error("Error dalam proses import:", error);

    // Hapus file jika terjadi error
    if (savedFiles && savedFiles.filename) {
      await DeleteFiles(savedFiles.filename);
    }

    // Gunakan BaseResponse untuk error juga
    await BaseResponse(res, 500, req.result_token, {
      message: "Terjadi kesalahan saat mengimport data",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

// delete
PricetagItemControllers.post(`/pricetag-item-delete`, VerifyToken(), async (req, res) => {
  try {
    const data = await req.body;

    for (const uid of data) {
      const PricetagItem = await new ServicePricetagItem({ unique_id: uid });

      const hapus = await PricetagItem.delete();
    }

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PricetagItemControllers;
