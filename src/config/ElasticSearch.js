// elastic.js
import { Client } from "@elastic/elasticsearch";
import LoadEnv from "../libs/LoadEnv";

const isTestEnv = process.env.NODE_ENV === "test" || Boolean(process.env.JEST_WORKER_ID);

LoadEnv();
const ENV = process.env.NODE_ENV;
const node =
  process.env.ELASTIC_URL ||
  (ENV === "production" ? "https://ess.togu.co.id" : "http://192.168.1.96:9200");

const Elastic = new Client({
  node,
});

if (!isTestEnv && process.env.NODE_ENV !== "test") {
  (async () => {
    try {
      const response = await Elastic.ping();

      if (response) {
        console.log("✅ Elasticsearch connected");
      } else {
        console.log("❌ Elasticsearch not responding");
      }
    } catch (error) {
      console.error("❌ Elasticsearch connection failed");
      console.error(error.message);
    }
  })();
}

export const ELASTIC_INDEX_MAP = {
  canvassing: "trums_canvassing",
  canvassing_item: "trums_canvassing_item",
  canvassing_vendor: "trums_canvassing_vendor",
};

export const resolveElasticIndex = (table) => ELASTIC_INDEX_MAP[table] || table;

export default Elastic;
