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

    if (cleanUrl.resource === "search") {
      cleanUrl.resource = data.table;
      cleanUrl.action = "read";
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
            where: {
              permission: {
                permission_name: {
                  contains: cleanUrl.resource,
                },
              },
            },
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

      if (cleanUrl.resource !== "permission" && cleanUrl.resource !== "menu" && cleanUrl.resource !== "people") {
        // Cek apakah user punya permission sesuai action
        const hasBaseAction = cekUser.user_permissions.some((e) =>
          e.permission.slug.includes(`${cleanUrl.resource}-${cleanUrl.action}`)
        );

        if (!hasBaseAction) {
          return res.status(403).json({ success: false, message: "action not permitted" });
        }

        // Jika ada unique_id, pastikan juga punya permission update
        if (data.unique_id && cleanUrl.action === "create") {
          const updateAction = cleanUrl.action.replace("create", "update");
          // const hasUpdateAction = cekUser.user_permissions.some((e) => e.permission.slug === updateAction);
          const hasUpdateAction = cekUser.user_permissions.some((e) =>
            e.permission.slug.includes(`${cleanUrl.resource}-${updateAction}`)
          );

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
          if (e.permission) permission.push({ name: e.permission.slug, menu: e.permission.menu });
        }

        cekUser.user_permissions = permission.length > 0 ? permission : null;
      }

      req.result_token = cekUser;
      next();
    });
  } catch (error) {
    return false;
  }
};
