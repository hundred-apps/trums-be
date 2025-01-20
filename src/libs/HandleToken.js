import jwt from "jsonwebtoken";
import { model_user_devices } from "../models/models";
import LoadEnv from "./LoadEnv";

LoadEnv();

const model = model_user_devices;

export const sign_jwt = (payload) => {
  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: "7d" });
};

export const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(403).json({ success: false, message: "Token not provided" });
    }

    let token = await authHeader.split(" ")[1];

    jwt.verify(token, process.env.SECRET_KEY, async (err, decoded) => {
      if (err) {
        return res.status(401).json({ success: false, message: "Failed to authenticate token", message: err });
      }

      const cekUserDevice = await model.findFirst({
        where: {
          user_id: +decoded.user_id,
          platform: decoded.platform,
          fcm_token: decoded.fcm_token,
        },
        include: {
          user: {
            include: {
              group_members: true,
            },
          },
        },
      });

      if (cekUserDevice === null || cekUserDevice.identifier !== decoded.identifier) {
        return res.status(404).json({ success: false, message: "user berbeda" });
      }

      req.result_token = cekUserDevice;
      next();
    });
  } catch (error) {
    return false;
  }
};
