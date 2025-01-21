import jwt from "jsonwebtoken";
import LoadEnv from "./LoadEnv";
import PeopleModel from "../models/PeopleModel";

LoadEnv();

const model = PeopleModel;

export const SignJwt = (payload) => {
  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: "7d" });
};

export const VerifyToken = (requiredPermission, action) => async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ success: false, message: "Token not provided" });
    }

    let token = await authHeader.split(" ")[1];

    jwt.verify(token, process.env.SECRET_KEY, async (err, decoded) => {
      if (err) {
        return res.status(401).json({ success: false, message: "Failed to authenticate token", message: err });
      }

      const cekUser = await model.findUnique({
        where: {
          unique_id: decoded.user.unique_id,
        },
        include: {
          user_permissions: {
            include: {
              permission: {
                include: {
                  menu: true,
                },
              },
            },
          },
        },
      });

      if (!cekUser) {
        return res.status(404).json({ success: false, message: "user berbeda" });
      }

      cekUser.user_permissions.forEach((e) => {
        console.log(e.permission);
      });

      if (requiredPermission) {
        const valid = cekUser.user_permissions.some((e) => e.permission.menu.name === requiredPermission);

        if (!valid) {
          return res.status(403).json({ success: false, message: "not authorized" });
        }

        const cekAction = cekUser.user_permissions.some((e) => e.permission.permission_name.split(" ")[0] === action);

        if (!cekAction) {
          return res.status(403).json({ success: false, message: "not authorized action" });
        }
      }

      req.result_token = cekUser;
      next();
    });
  } catch (error) {
    return false;
  }
};
