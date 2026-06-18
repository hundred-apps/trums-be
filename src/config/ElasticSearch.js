// elastic.js
import { Client } from "@elastic/elasticsearch";
import LoadEnv from "../libs/LoadEnv";

LoadEnv();
const ENV = process.env.NODE_ENV;
let node = "";

if (ENV === "production") {
  node = "https://ess.togu.co.id";
} else {
  node = "http://192.168.1.96:9300";
}

const Elastic = new Client({
  node,
});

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

export default Elastic;
