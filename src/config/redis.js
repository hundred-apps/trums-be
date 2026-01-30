import Redis from "ioredis";

export const redis = new Redis({
  host: "192.168.1.96",
  port: 6379,
  // JANGAN isi password kalau Redis memang tidak pakai password
});

redis.on("connect", () => {
  console.log("✅ Redis connected (server 192.168.1.96)");
});

redis.on("error", (err) => {
  console.error("❌ Redis error:", err);
});
