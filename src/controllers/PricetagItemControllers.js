import express from "express";
import { VerifyToken } from "../libs/jwt";
import ps from "../models/PrismaModel";
import { ServicePricetagItem } from "../services/PricetagItem";
import PriceTagItemModel from "../models/PriceTagItemModel";
import cleanObject from "../libs/CleanObject";
import TableConfig from "../config/TableConfig";
import { handleKeyword } from "../libs/HandleColumnSearch";
import { BaseResponse } from "../libs/BaseRespon";
import UploadFile from "../libs/HandleUpload";
import { DeleteFiles } from "../libs/DeleteFiles";
import XLSX from "xlsx";
import path from "path";
import { HelperDelete } from "../helper/HelperDelete";
import { ServicePriceTag } from "../services/Pricetag";
import { handleImage } from "../helper/HelperExcel";
import ExcelJS from "exceljs";
import { getReferencePricetagItem } from "../helper/HelperPricetagItem";
import { HelperGetTransactionRef } from "../helper/HelperRefrenceTransaction";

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

    const rootFiles = []; // files[i]
    // const itemFiles = []; // files[i]
    for (const f of files) {
      let m;

      if (f.fieldname === "files") {
        rootFiles.push(f);
        continue;
      }

      m = f.fieldname.match(/^files\[(\d+)\]$/);
      if (m) {
        rootFiles.push(f);
        continue;
      }

      // ✅ inspection_item[i][files]
      // m = f.fieldname.match(/^inspection_item\[(\d+)\]\[files\]$/);
      // if (m) {
      //   (itemFiles[m[1]] ??= []).push(f);

      //   continue;
      // }
    }

    data.files = rootFiles;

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

      if (!result) {
        return await BaseResponse(res, 404, req.result_token, null, false);
      }

      await BaseResponse(res, 200, req.result_token, result, "berhasil");
    } else {
      const cleanData = await cleanObject(data);

      // Convert to numbers and validate
      const pageNumber = parseInt(offset, 10);
      const limitNumber = parseInt(limit, 10);
      const skip = (offset - 1) * limit;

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
        var keyword = handleKeyword(config.searchFields, data.keyword);

        keyword.push({
          catalogue: {
            brand: {
              name: {
                contains: data.keyword,
              },
            },
          },
          canvassing_vendor: {
            some: {
              vendor: {
                name: {
                  contains: data.keyword,
                },
              },
            },
          },
        });

        orConditions = keyword;
      }

      const items = await PriceTagItemModel.findMany({
        where: {
          // ...(cleanData.catalogue_id && { catalogue_id: data.catalogue_id }),
          // pricetag: pricetagConditions,
          // ...(orConditions.length > 0 && { OR: orConditions }), // masukkan OR kalau ada keyword
          pricetag: {
            type: {
              in: ["in"],
            },
          },
          catalogue: {
            OR: [
              {
                name: {
                  contains: data.keyword,
                },
              },
              {
                sn: {
                  contains: data.keyword,
                },
              },
            ],
          },
        },
        include: config.includes,
        take: limitNumber,
        skip: parseInt(skip),
      });

      if (items.length > 0) {
        for (const e of items) {
          await getReferencePricetagItem(e);
          await HelperGetTransactionRef("pricetag_item", e);
        }
      }

      const totalData = await PriceTagItemModel.count({
        where: {
          // ...(cleanData.catalogue_id && { catalogue_id: data.catalogue_id }),
          // pricetag: pricetagConditions,
          // ...(orConditions.length > 0 && { OR: orConditions }), // masukkan OR kalau ada keyword

          catalogue: {
            OR: [
              {
                name: {
                  contains: data.keyword,
                },
              },
              {
                sn: {
                  contains: data.keyword,
                },
              },
            ],
          },
        },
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
        // const totalItems = result.length;
        const totalPages = Math.ceil(totalData / limitNumber);
        // const startIndex = (pageNumber - 1) * limitNumber;
        // const endIndex = startIndex + limitNumber;

        // for (const e of result) {
        //   const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
        //   e.files = findFiles;

        //   if (e.pricetag) {
        //     const findFiles = await HelperGetFiles("pricetag", e.pricetag.unique_id);
        //     e.pricetag.files = findFiles;
        //   }
        // }

        // paginatedResult = result.slice(startIndex, endIndex);

        paginationInfo = {
          current_page: pageNumber,
          total_page: totalPages,
          total_data: totalData,
        };
      } else {
        if (paginatedResult) {
          // for (const e of paginatedResult) {
          // const findFiles = await HelperGetFiles("pricetag_item", paginatedResult.unique_id);
          // paginatedResult.files = findFiles;
          // // }
          // if (paginatedResult.pricetag) {
          //   const findFiles = await HelperGetFiles("pricetag", paginatedResult.pricetag.unique_id);
          //   paginatedResult.pricetag.files = findFiles;
          // }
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

// hino
PricetagItemControllers.post(`/import-pricetag`, UploadFile.single("file"), VerifyToken(), async (req, res) => {
  let savedFiles = null;
  const files = req.file;
  const { result_token } = req;
  const data = await req.body;
  savedFiles = files;

  try {
    // Validasi file
    if (!files) {
      return res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
    }

    if (!data.tag_id) {
      throw new Error("tag_id is required");
    }

    if (!data.catalogue_brand_id) {
      throw new Error("catalogue_brand_id is required");
    }

    // ========================================
    // CRITICAL: Increase request timeout
    // ========================================
    req.setTimeout(30 * 60 * 1000); // 30 menit
    res.setTimeout(30 * 60 * 1000); // 30 menit

    // ========================================
    // STREAMING EXCEL READ untuk Memory Efficiency
    // ========================================
    const filePath = path.join(__dirname, "../../public/files/", files.filename);

    // Baca file dengan streaming option untuk large files
    const workbook = XLSX.readFile(filePath, {
      cellDates: true,
      cellNF: false,
      cellText: false,
      // Untuk file besar, matikan beberapa fitur parsing
      sheetStubs: false,
      defval: "",
    });

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Convert dengan chunking untuk avoid memory spike
    const jsonData = XLSX.utils.sheet_to_json(worksheet, {
      defval: "",
      blankrows: false, // Skip blank rows
    });

    // Validasi data Excel tidak kosong
    if (!jsonData || jsonData.length === 0) {
      throw new Error("File Excel kosong atau format tidak sesuai");
    }

    console.log(`📊 Total rows dari Excel: ${jsonData.length}`);

    // ========================================
    // MEMORY OPTIMIZATION: Process & Transform in Chunks
    // ========================================
    const applyDiscount = (price, discountPercentage = 0) => {
      if (discountPercentage <= 0) return price;
      if (discountPercentage >= 100) return 0;
      const discount = price * (discountPercentage / 100);
      return Math.round((price - discount) * 100) / 100;
    };

    const DISCOUNT_PERCENTAGE = 30;
    const TRANSFORM_CHUNK_SIZE = 1000; // Transform 1000 rows at a time

    let allTransformedData = [];

    // Transform data in chunks untuk avoid memory spike
    for (let i = 0; i < jsonData.length; i += TRANSFORM_CHUNK_SIZE) {
      const chunk = jsonData.slice(i, i + TRANSFORM_CHUNK_SIZE);

      const transformedChunk = chunk
        .map((row) => {
          const catalogueSn = String(row["NO PARTS"] || "").trim();
          const substitution = String(row["SUBTITUSI"] || "").trim();
          const originalPrice = parseFloat(row["Pricelist"] || 0);
          const discountedPrice = applyDiscount(originalPrice, DISCOUNT_PERCENTAGE);

          return {
            tag_id: data.tag_id,
            catalogue_brand_id: data.catalogue_brand_id,
            catalogue_name: String(row["NAMA PARTS"] || "").trim(),
            catalogue_sn: catalogueSn,
            price: discountedPrice,
            quantity: 1,
            unit_name: "pcs",
            ...(substitution &&
              substitution !== catalogueSn && {
                catalogue_substitutions_id: substitution,
              }),
            created_by: result_token?.unique_id,
          };
        })
        .filter((item) => item.catalogue_sn && item.catalogue_name && item.price >= 0);

      allTransformedData = allTransformedData.concat(transformedChunk);

      // Clear chunk dari memory
      chunk.length = 0;
    }

    // Clear original jsonData dari memory
    jsonData.length = 0;

    // Validasi ada data valid
    if (allTransformedData.length === 0) {
      throw new Error("Tidak ada data valid untuk diproses");
    }

    console.log(`✅ Valid data setelah transform: ${allTransformedData.length}`);

    // ========================================
    // OPTIMIZED BATCH PROCESSING
    // ========================================
    const chunkArray = (array, chunkSize) => {
      const chunks = [];
      for (let i = 0; i < array.length; i += chunkSize) {
        chunks.push(array.slice(i, i + chunkSize));
      }
      return chunks;
    };

    const batchUpsertOptimized = async (dataToProcess, chunkSize = 100, concurrency = 3) => {
      const chunks = chunkArray(dataToProcess, chunkSize);
      let successCount = 0;
      let errorCount = 0;
      const failedItems = [];

      const totalChunks = chunks.length;
      let processedChunks = 0;

      console.log(`🚀 Memulai proses ${dataToProcess.length} data dalam ${totalChunks} chunks`);
      console.log(`⚙️ Config: Chunk=${chunkSize}, Concurrency=${concurrency}`);

      // Process chunks dengan concurrency limit
      for (let i = 0; i < chunks.length; i += concurrency) {
        const batchGroup = chunks.slice(i, i + concurrency);
        const batchGroupNumber = Math.floor(i / concurrency) + 1;
        const totalBatchGroups = Math.ceil(chunks.length / concurrency);

        const startTime = Date.now();

        // Process multiple batches in parallel
        const batchPromises = batchGroup.map(async (chunk, batchIndex) => {
          const actualChunkNumber = i + batchIndex + 1;
          const batchResults = {
            chunkNumber: actualChunkNumber,
            success: 0,
            failed: 0,
            errors: [],
          };

          // CRITICAL: Process items dengan controlled concurrency
          const ITEM_CONCURRENCY = 5; // Turunkan dari 10 ke 5 untuk stability

          for (let j = 0; j < chunk.length; j += ITEM_CONCURRENCY) {
            const itemGroup = chunk.slice(j, j + ITEM_CONCURRENCY);

            const itemPromises = itemGroup.map(async (item) => {
              try {
                const PricetagItem = new ServicePricetagItem(item);
                await ps.$transaction(
                  async (tx) => {
                    return await PricetagItem.upsert(tx);
                  },
                  {
                    timeout: 60000, // Increase timeout ke 60 detik
                    maxWait: 120000, // Max wait 2 menit
                  },
                );

                batchResults.success++;
                return { status: "success" };
              } catch (itemError) {
                console.log({ status: "error", error: itemError.message });

                batchResults.failed++;
                batchResults.errors.push({
                  catalogue_sn: item.catalogue_sn,
                  error: itemError.message,
                });
                return { status: "error", error: itemError.message };
              }
            });

            // Wait for item group dengan error handling
            const results = await Promise.allSettled(itemPromises);

            // Optional: Log rejected promises
            results.forEach((result, idx) => {
              if (result.status === "rejected") {
                console.error(`Item promise rejected:`, result.reason);
              }
            });

            // CRITICAL: Jeda antar item group untuk prevent DB overload
            if (j + ITEM_CONCURRENCY < chunk.length) {
              await new Promise((resolve) => setTimeout(resolve, 50));
            }
          }

          return batchResults;
        });

        // Wait for all batches in this group
        const batchGroupResults = await Promise.allSettled(batchPromises);

        // Aggregate results
        batchGroupResults.forEach((result, idx) => {
          if (result.status === "fulfilled") {
            successCount += result.value.success;
            errorCount += result.value.failed;
            if (result.value.errors.length > 0) {
              failedItems.push(...result.value.errors);
            }
            processedChunks++;
          } else {
            console.error(`Batch group error:`, result.reason);
            errorCount += batchGroup[idx]?.length || 0;
          }
        });

        const endTime = Date.now();
        const duration = ((endTime - startTime) / 1000).toFixed(2);

        // Progress update
        const processed = Math.min((i + concurrency) * chunkSize, dataToProcess.length);
        const percentage = ((processed / dataToProcess.length) * 100).toFixed(1);
        const estimatedRemaining = (dataToProcess.length - processed) / (processed / (endTime - Date.now())) / 1000;

        console.log(
          `📈 Progress: ${processed}/${dataToProcess.length} (${percentage}%) | ` +
            `Batch ${batchGroupNumber}/${totalBatchGroups} | ` +
            `Duration: ${duration}s | ` +
            `Success: ${successCount} | Failed: ${errorCount}`,
        );

        // CRITICAL: Longer delay between batch groups
        // Prevent DB connection pool exhaustion
        if (i + concurrency < chunks.length) {
          await new Promise((resolve) => setTimeout(resolve, 500)); // 500ms delay
        }

        // CRITICAL: Force garbage collection hint setiap 10 batch groups
        if (batchGroupNumber % 10 === 0 && global.gc) {
          global.gc();
        }
      }

      return {
        total: dataToProcess.length,
        success: successCount,
        failed: errorCount,
        batches: chunks.length,
        failed_items: failedItems,
      };
    };

    // ========================================
    // EXECUTION dengan Optimized Settings
    // ========================================
    // Tuning untuk 50k data:
    // - Chunk size lebih besar = less chunks, faster
    // - Concurrency lebih kecil = safer, prevent timeout
    // - Item concurrency lebih kecil = prevent DB overload

    const BATCH_SIZE = 100; // 100 items per chunk (naik dari 50)
    const CONCURRENCY = 3; // 3 chunks parallel (turun dari 5 untuk safety)

    console.log(`\n🎯 Starting import with optimized settings for large dataset...`);
    const overallStartTime = Date.now();

    const batchResult = await batchUpsertOptimized(allTransformedData, BATCH_SIZE, CONCURRENCY);

    const overallEndTime = Date.now();
    const totalDuration = ((overallEndTime - overallStartTime) / 1000 / 60).toFixed(2);

    console.log(`\n✅ Import completed in ${totalDuration} minutes`);
    console.log(`📊 Success: ${batchResult.success}/${batchResult.total}`);
    console.log(`❌ Failed: ${batchResult.failed}/${batchResult.total}`);

    // Tampilkan sample failed items
    if (batchResult.failed_items.length > 0) {
      console.log(`\n⚠️ Failed items sample (first 10 of ${batchResult.failed_items.length}):`);
      batchResult.failed_items.slice(0, 10).forEach((item, idx) => {
        console.log(`  ${idx + 1}. ${item.catalogue_sn}: ${item.error}`);
      });
    }

    // ========================================
    // MEMORY CLEANUP
    // ========================================
    allTransformedData.length = 0;
    allTransformedData = null;

    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }

    // Hapus file setelah berhasil
    if (savedFiles?.filename) {
      await DeleteFiles(savedFiles.filename);
      savedFiles = null;
    }

    // Response
    const responseMessage = `Import selesai! ${batchResult.success} data berhasil${
      batchResult.failed > 0 ? `, ${batchResult.failed} data gagal` : ""
    }`;

    await BaseResponse(res, 201, req.result_token, {
      message: responseMessage,
      summary: {
        total_data: batchResult.total,
        success_count: batchResult.success,
        failed_count: batchResult.failed,
        success_rate: `${((batchResult.success / batchResult.total) * 100).toFixed(2)}%`,
        duration_minutes: totalDuration,
        total_batches: batchResult.batches,
        batch_size: BATCH_SIZE,
        concurrency: CONCURRENCY,
        failed_items_count: batchResult.failed_items.length,
        failed_items_sample: batchResult.failed_items.slice(0, 5),
      },
    });
  } catch (error) {
    console.error("❌ Error dalam proses import:", error);

    // Cleanup file on error
    if (savedFiles?.filename) {
      try {
        await DeleteFiles(savedFiles.filename);
      } catch (deleteError) {
        console.error("Error deleting file:", deleteError);
      }
    }

    await BaseResponse(res, 500, req.result_token, {
      message: "Terjadi kesalahan saat mengimport data",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

const normalizePrice = (value) => {
  if (!value) return 0;

  // kalau sudah number
  if (typeof value === "number") {
    return parseInt(value.toString().replace(/\./g, ""));
  }

  // kalau string
  return parseInt(value.replace(/\./g, ""));
};

// import catalogue template
PricetagItemControllers.post("/import-penawaran", VerifyToken(), UploadFile.any(), async (req, res) => {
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
  if (!data.category) {
    data.category = "penawaran";
  }

  if (!data.type) {
    data.type = "in";
  }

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

    const filePath = path.join(__dirname, "../../public/files/", excel.filename);

    const requiredHeaders = ["Merk", "Item", "Part Number", "Harga", "Unit"];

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

        const partNumber = row.getCell(headerMap["Part Number"]).value
          ? String(row.getCell(headerMap["Part Number"]).value).trim()
          : null;

        if (!partNumber || String(partNumber).trim() === "") {
          throw new Error(`part number wajib di isi di ${worksheet.name}`);
        }

        const merk = row.getCell(headerMap["Merk"]).value ? String(row.getCell(headerMap["Merk"]).value).trim() : null;

        if (!merk || String(merk).trim() === "") {
          throw new Error(`merk wajib di isi di ${worksheet.name}`);
        }

        const item = String(itemCell).trim();

        if (!item || String(item).trim() === "") {
          throw new Error(`item wajib di isi di ${worksheet.name}`);
        }

        const unit = row.getCell(headerMap["Unit"]).value ? String(row.getCell(headerMap["Unit"]).value).trim() : null;
        if (!unit || String(unit).trim() === "") {
          throw new Error(`unit wajib di isi di ${worksheet.name}`);
        }

        const harga = row.getCell(headerMap["Harga"]).value;
        if (!harga || String(harga).trim() === "") {
          throw new Error(`harga wajib di isi di ${worksheet.name}`);
        }

        const stok = row.getCell(headerMap["Stok"]).value || 0;

        const description = row.getCell(headerMap["Deskripsi"]).value
          ? String(row.getCell(headerMap["Deskripsi"]).value).trim()
          : null;

        let namaItem = item;

        if (partNumber) namaItem = `[${partNumber}] ${namaItem}`;

        if (unit && unit.toLowerCase() !== "pcs" && stok !== 0) namaItem = `${namaItem} ${unit.toLowerCase()}`;

        if (merk) namaItem = `${namaItem}-${merk.toLowerCase()}`;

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
          catalogue_brand_name: merk || null,
          catalogue_name: namaItem || null,
          catalogue_sn: partNumber || null,
          catalogue_description: description || null,
          price: normalizePrice(row.getCell(headerMap["Harga"]).value),
          quantity: stok || 0,
          unit_name: unit || null,
          ...(filesData.length && { files: filesData }),
        });
      }
    }

    if (result.length > 0) {
      data = { ...data, pricetag_item: result };
    } else {
      throw new Error("Tidak ada data valid untuk diproses");
    }

    // console.log(JSON.stringify(data, null, 2));

    // throw new Error("stop");

    const Pricetag = await new ServicePriceTag(data);
    const upsert = await ps.$transaction(
      async (tx) => {
        return await Pricetag.upsert(tx);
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

// delete
PricetagItemControllers.post(`/pricetag-item-delete`, VerifyToken(), async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;

    const upsert = await ps.$transaction(async (tx) => {
      for (const e of data) {
        const hapusData = { unique_id: e, created_by: result_token?.unique_id };
        const hapus = await HelperDelete(tx, "pricetag_item", hapusData, true);
      }
    });

    await BaseResponse(res, 201, req.result_token, false, "berhasil delete");
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default PricetagItemControllers;
