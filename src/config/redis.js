import { createClient } from "redis";

const redisClient = createClient({
  socket: {
    host: "127.0.0.1", // Gunakan IPv4
    port: 6379,
  },
  password: "developer04",
});

redisClient.on("error", (err) => console.log("Redis Error:", err));

const connectRedis = async () => {
  try {
    await redisClient.connect();
    console.log("Connected to Redis");
  } catch (err) {
    console.error("Redis Connection Error:", err);
  }
};

connectRedis(); // Panggil fungsi untuk menjalankan koneksi

export default redisClient;
