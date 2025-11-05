import jwt from "jsonwebtoken";
import LoadEnv from "./LoadEnv";
import PeopleModel from "../models/PeopleModel";
import { parseUrl } from "./ParseUrl";

LoadEnv();

const model = PeopleModel;

export const SignJwt = (payload) => {
  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: "7d" });
};

export const VerifyToken = (action) => async (req, res, next) => {
  try {
    const url = await req.url;
    const data = await req.body;
    const authHeader = req.headers.authorization;

    const cleanUrl = parseUrl(url);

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
                  menu: {
                    select: {
                      unique_id: true,
                      name: true,
                      parent_id: true,
                      route: true,
                      icon: true,
                      order: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!cekUser) {
        return res.status(404).json({ success: false, message: "user not found" });
      }

      if (action) {
        // Cek apakah user punya permission sesuai action
        const hasBaseAction = cekUser.user_permissions.some((e) => e.permission.slug === action);

        if (!hasBaseAction) {
          return res.status(403).json({ success: false, message: "action not permitted" });
        }

        // Jika ada unique_id, pastikan juga punya permission update_XXX
        if (data.unique_id && action.startsWith("create_")) {
          const updateAction = action.replace("create_", "update_");
          const hasUpdateAction = cekUser.user_permissions.some((e) => e.permission.slug === updateAction);

          if (!hasUpdateAction) {
            return res.status(403).json({
              success: false,
              message: "update action not permitted",
            });
          }
        }
      }

      const permission = [];
      if (cekUser.user_permissions) {
        for (const e of cekUser.user_permissions) {
          permission.push({ name: e.permission.slug, menu: e.permission.menu });
        }

        cekUser.user_permissions = permission;
      }

      req.result_token = cekUser;
      next();
    });
  } catch (error) {
    return false;
  }
};
