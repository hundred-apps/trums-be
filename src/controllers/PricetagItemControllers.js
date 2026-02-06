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
import { HelperDelete } from "../helper/HelperDelete";

const PricetagItemControllers = express.Router();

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
    const config = TableConfig["pricetag_item"];

    const { uid } = req.params;
    const data = req.body;

    let result;

    if (uid) {
      result = await new ServicePricetagItem({ unique_id: uid }).get();

      await BaseResponse(res, 200, req.result_token, result, "berhasil");
    } else {
      const cleanData = await cleanObject(data);

      // ==========================
      // BASIC SETUP
      // ==========================
      const pageNumber = parseInt(offset, 10);
      const limitNumber = parseInt(limit, 10);
      const skip = (pageNumber - 1) * limitNumber;

      if (!cleanData.type) cleanData.type = "single";
      if (cleanData.quantity === 0) delete cleanData.quantity;
      if (cleanData.contact?.length === 0) delete cleanData.contact;
      if (cleanData.location?.length === 0) delete cleanData.location;
      if (cleanData.owner_id?.length === 0) delete cleanData.owner_id;

      if (!["single", "multi"].includes(cleanData.type)) {
        return BaseResponse(res, 403, req.result_token, false, "type must single or multi", false);
      }

      // ==========================
      // PRICETAG CONDITIONS
      // ==========================
      const allValues = [...(cleanData.location ?? []), ...(cleanData.contact ?? [])];

      let pricetagConditions = {};

      if (cleanData.owner_id?.length > 0) {
        pricetagConditions.owner_id = Array.isArray(cleanData.owner_id)
          ? { in: cleanData.owner_id }
          : cleanData.owner_id;
      }

      if (cleanData.category?.length > 0) {
        pricetagConditions.category = Array.isArray(cleanData.category)
          ? { in: cleanData.category }
          : cleanData.category;
      }

      if (cleanData.pricetag_type?.length > 0) {
        pricetagConditions.type = Array.isArray(cleanData.pricetag_type)
          ? { in: cleanData.pricetag_type }
          : cleanData.pricetag_type;
      }

      if (cleanData.date) {
        pricetagConditions.start_date = { lte: cleanData.date };
        pricetagConditions.end_date = { gte: cleanData.date };
      }

      if (allValues.length > 0) {
        pricetagConditions.pricetag_condition = {
          some: {
            value: { in: allValues },
          },
        };
      }

      // ==========================
      // KEYWORD BUILDER (DIBATASI)
      // ==========================
      const buildKeywordOR = (keyword) => {
        if (!keyword) return [];

        return [
          { unique_id: { contains: keyword } },
          {
            catalogue: {
              name: { contains: keyword },
            },
          },
          {
            catalogue: {
              brand: {
                name: { contains: keyword },
              },
            },
          },
        ];
      };

      const orConditions = buildKeywordOR(data.keyword);
      const isKeywordSearch = orConditions.length > 0;

      // ==========================
      // WHERE CLAUSE (SATU SUMBER)
      // ==========================
      const where = {
        pricetag: {
          category: {
            in: ["penawaran"],
          },
        },
        OR: [
          {
            unique_id: {
              contains: "wifi",
            },
          },
          {
            tag_id: {
              contains: "wifi",
            },
          },
          {
            catalogue_id: {
              contains: "wifi",
            },
          },
          {
            inventory_id: {
              contains: "wifi",
            },
          },
          {
            unit_id: {
              contains: "wifi",
            },
          },
          {
            unit_name: {
              contains: "wifi",
            },
          },
          {
            catalogue: {
              name: {
                contains: "wifi",
              },
            },
          },
          {
            inventory: {
              unit_name: {
                contains: "wifi",
              },
            },
          },
          {
            pricetag: {
              name: {
                contains: "wifi",
              },
            },
          },
          {
            pricetag: {
              owner_id: {
                contains: "wifi",
              },
            },
          },
          {
            pricetag: {
              to_id: {
                contains: "wifi",
              },
            },
          },
          {
            catalogue: {
              brand: {
                name: {
                  contains: "wifi",
                },
              },
            },
          },
          {
            canvassing_vendor: {
              some: {
                vendor: {
                  name: {
                    contains: "wifi",
                  },
                },
              },
            },
          },
        ],
      };

      console.log(JSON.stringify(where, null, 2));

      // ==========================
      // QUERY DB (OPTIMIZED)
      // ==========================
      const take = isKeywordSearch ? 20 : limitNumber;
      const skipDB = isKeywordSearch ? 0 : skip;

      const items = await PriceTagItemModel.findMany({
        where,
        include: config.includes,
        take,
        skip: skipDB,
        orderBy: { created_at: "desc" },
      });

      const totalData = isKeywordSearch ? items.length : await PriceTagItemModel.count({ where });

      // ==========================
      // OPERATOR MAP
      // ==========================
      const operatorFunctions = {
        is_equal: (a, b) => a == b,
        greater_than: (a, b) => a >= b,
        less_than: (a, b) => a <= b,
        is_not: (a, b) => a != b,
      };

      // ==========================
      // FILTER LOGIC (JS)
      // ==========================
      let bestMatch = [];

      for (const item of items) {
        const conditions = item?.pricetag?.pricetag_condition;
        if (!conditions?.length) continue;

        const onlyHasQuantity = cleanData.quantity && !cleanData.location && !cleanData.contact;

        if (onlyHasQuantity) {
          const quantityCondition = conditions.find((c) => c.variable_pricetag?.name === "item_quantity");

          if (!quantityCondition) {
            bestMatch.push({ item, trueCount: 0 });
            continue;
          }

          const operation = quantityCondition.operation_pricetag?.name;
          const value = quantityCondition.value;

          const result = operatorFunctions[operation]?.(cleanData.quantity, value);
          if (result) bestMatch.push({ item, trueCount: 1 });
          continue;
        }

        let trueCount = 0;
        let skipItem = false;

        for (const dbCond of conditions) {
          const operation = dbCond.operation_pricetag?.name;
          const variable = dbCond.variable_pricetag?.name;
          const value = dbCond.value;

          let inputs = [];

          if (variable === "item_quantity" && cleanData.quantity) {
            inputs = [cleanData.quantity];
          }
          if (variable === "location" && cleanData.location) {
            inputs = Array.isArray(cleanData.location) ? cleanData.location : [cleanData.location];
          }
          if (variable === "contact" && cleanData.contact) {
            inputs = Array.isArray(cleanData.contact) ? cleanData.contact : [cleanData.contact];
          }

          if (inputs.length === 0) continue;

          let passed = inputs.some((i) => operatorFunctions[operation]?.(i, value));
          if (operation === "is_not") passed = !passed;

          if (variable === "item_quantity" && !passed) {
            skipItem = true;
            break;
          }

          if (passed) trueCount++;
        }

        if (!skipItem && trueCount > 0) {
          bestMatch.push({ item, trueCount });
        }
      }

      // ==========================
      // PICK RESULT
      // ==========================
      let result = [];

      if (bestMatch.length > 0) {
        if (cleanData.type === "single") {
          bestMatch.sort((a, b) => b.trueCount - a.trueCount);
          result = bestMatch[0].item;
        } else {
          result = bestMatch.map((b) => b.item);
        }
      }

      if (!result || (Array.isArray(result) && result.length === 0)) {
        return BaseResponse(res, 404, req.result_token, false, "Data tidak ditemukan", false);
      }

      // ==========================
      // BATCH FILE ATTACH (ANTI N+1)
      // ==========================
      const attachFilesBatch = async (items) => {
        const itemIds = items.map((i) => i.unique_id);
        const pricetagIds = items.map((i) => i.pricetag?.unique_id).filter(Boolean);

        const itemFiles = await HelperGetFilesBatch("pricetag_item", itemIds);
        const pricetagFiles = await HelperGetFilesBatch("pricetag", pricetagIds);

        for (const item of items) {
          item.files = itemFiles[item.unique_id] || [];

          if (item.pricetag) {
            item.pricetag.files = pricetagFiles[item.pricetag.unique_id] || [];
          }
        }
      };

      Array.isArray(result) ? await attachFilesBatch(result) : await attachFilesBatch([result]);

      // ==========================
      // RESPONSE
      // ==========================
      const extra =
        cleanData.type === "multi"
          ? {
              current_page: pageNumber,
              total_page: Math.ceil(totalData / limitNumber),
              total_data: totalData,
              keyword_mode: isKeywordSearch,
            }
          : {};

      return BaseResponse(res, 200, req.result_token, result, "berhasil", true, extra);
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
    const XLSX = require("xlsx");
    const fs = require("fs");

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
