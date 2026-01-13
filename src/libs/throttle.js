// middleware/throttle.js
const requestStore = new Map();

export const throttle = ({ limit = 5, windowMs = 10_000 } = {}) => {
  return (req, res, next) => {
    const ip = req.ip;
    const now = Date.now();

    if (!requestStore.has(ip)) {
      requestStore.set(ip, []);
    }

    const timestamps = requestStore.get(ip);

    // hapus request lama
    const validRequests = timestamps.filter((time) => now - time < windowMs);

    validRequests.push(now);
    requestStore.set(ip, validRequests);

    if (validRequests.length > limit) {
      return res.status(429).json({
        success: false,
        message: "Too many request, try again 1 minute later.",
      });
    }

    next();
  };
};
