import jwt from "jsonwebtoken";
import LoadEnv from "./LoadEnv";
import PeopleModel from "../models/PeopleModel";
import { parseUrl } from "./ParseUrl";
import { DeleteFiles } from "./DeleteFiles";
import { CekPermissions } from "./CekPermission";
import TableConfig from "../config/TableConfig";

LoadEnv();

const model = PeopleModel;

export const SignJwt = (payload) => {
  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn: "7d" });
};

// Helper function untuk cleanup files
const cleanupFiles = async (files) => {
  if (files) {
    await Promise.all(files.map((file) => DeleteFiles(file.filename)));
  }
};

export const VerifyToken = () => async (req, res, next) => {
  try {
    const { url, body: data, headers, files } = req;
    const authHeader = headers.authorization;
    const cleanUrl = parseUrl(url);
    let resource = cleanUrl.resource.replace(/-/g, "_");
    const flag = data.flag === "form" ? "form" : "list";

    // =========================
    // 1️⃣ Validasi token
    // =========================
    if (!authHeader) {
      await cleanupFiles(files);
      return res.status(401).json({ success: false, message: "Token not provided" });
    }

    // =========================
    // 2️⃣ Handle khusus untuk "search"
    // =========================
    if (resource === "search") {
      resource = data.table;
      cleanUrl.action = "read";
    }

    const table = await TableConfig[resource];
    const token = authHeader.split(" ")[1];

    // =========================
    // 3️⃣ Verifikasi token JWT
    // =========================
    jwt.verify(token, process.env.SECRET_KEY, async (err, decoded) => {
      if (err) {
        await cleanupFiles(files);
        return res.status(401).json({
          success: false,
          message: "Failed to authenticate token",
          error: err,
        });
      }

      // =========================
      // 4️⃣ Ambil data user dan permission
      // =========================
      const cekUser = await model.findUnique({
        where: { unique_id: decoded.user.unique_id },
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
        await cleanupFiles(files);
        return res.status(404).json({ success: false, message: "User not found" });
      }

      var relation;

      if (flag === "list") {
        // =========================
        // 5️⃣ Proses include & cek permission
        // =========================
        const processIncludes = async (cekUser, includes) => {
          if (!includes) return false;
          const result = {};

          for (const key in includes) {
            if (key === "files") continue;
            const value = includes[key];
            const keyForPermission = key.replace(/_/g, "-"); // ganti "_" jadi "-" untuk pengecekan permission

            if (typeof value === "boolean") {
              // boolean → langsung cek permission
              result[key] = await CekPermissions(cekUser, keyForPermission, "read");
            } else if (typeof value === "object" && value !== null) {
              // jika punya include → cek permission utama dulu
              if (value.include) {
                const hasPermission = await CekPermissions(cekUser, keyForPermission, "read");

                if (!hasPermission) {
                  result[key] = false;
                } else {
                  result[key] = { include: await processIncludes(cekUser, value.include) };
                }
              } else {
                // jika bukan include → langsung proses child object
                result[key] = await processIncludes(cekUser, value);
              }
            } else {
              result[key] = value;
            }
          }

          return result;
        };

        relation = await processIncludes(cekUser, table?.includes);
      } else {
        relation = table?.includes;
      }

      // =========================
      // 6️⃣ Filter user permissions sesuai resource
      // =========================
      let filtered;

      if (cleanUrl.resource === "catalogues" && cleanUrl.action === "inventory") {
        // ambil semua permission yang mengandung "catalogues" atau "inventory"
        filtered = cekUser.user_permissions.filter(
          (item) =>
            item.permission &&
            (item.permission.permission_name?.toLowerCase().includes("catalogues") ||
              item.permission.permission_name?.toLowerCase().includes("inventory"))
        );
      } else {
        // default filter
        filtered = cekUser.user_permissions.filter(
          (item) => item.permission && item.permission.permission_name?.toLowerCase().includes(resource.toLowerCase())
        );
      }

      // =========================
      // 7️⃣ Bypass resource tertentu
      // =========================
      // const bypassResources = ["list"];

      if (flag === "list") {
        // cek base action permission
        const cekAction = await CekPermissions(cekUser, resource.replace(/_/g, "-"), cleanUrl.action);

        if (!cekAction) {
          await cleanupFiles(files);
          return res.status(403).json({ success: false, message: "Action not permitted" });
        }

        // jika create tapi punya unique_id → perlu update permission juga
        if (data.unique_id && cleanUrl.action === "create") {
          const hasUpdateAction = await CekPermissions(cekUser, resource.replace(/_/g, "-"), "update");

          if (!hasUpdateAction) {
            await cleanupFiles(files);
            return res.status(403).json({ success: false, message: "Update action not permitted" });
          }

          if (data.status === "done") {
            const cekAction = await CekPermissions(cekUser, resource.replace(/_/g, "-"), "approve", data.unique_id);

            if (cekAction !== true) {
              await cleanupFiles(files);
              return res.status(403).json({ success: false, message: cekAction });
            }
          }
        }
      }

      // =========================
      // 8️⃣ Format hasil permission user
      // =========================
      cekUser.user_permissions =
        filtered
          .filter((e) => e.permission)
          .map((e) => ({
            name: e.permission?.slug || null,
            menu: e.permission.menu,
          })) || null;

      // =========================
      // 9️⃣ Lanjut ke middleware berikutnya
      // =========================
      if (flag) delete data.flag;
      req.result_token = cekUser;
      req.relation = relation ? relation : [];
      next();
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};
