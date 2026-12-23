import LoadEnv from "../libs/LoadEnv";

LoadEnv();

import ps from "../models/PrismaModel";
import { syncAllCanvassingToElastic } from "../helper/SycnElasticSearch";

async function main() {
  const batchSize = Number(process.env.BATCH_SIZE) || 100;
  console.log(
    `Mulai sync canvassing, canvassing_item, dan canvassing_vendor ke Elasticsearch (trums_canvassing, trums_canvassing_item, trums_canvassing_vendor, batchSize=${batchSize})...`,
  );

  const result = await syncAllCanvassingToElastic({ batchSize });

  console.log("Hasil sync:", JSON.stringify(result, null, 2));

  if (!result.success) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error("Sync canvassing ke Elasticsearch gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await ps.$disconnect();
  });
