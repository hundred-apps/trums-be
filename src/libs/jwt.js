import jwt from "jsonwebtoken";
import LoadEnv from "./LoadEnv";
import PeopleModel from "../models/PeopleModel";
import { parseUrl } from "./ParseUrl";
import { DeleteFiles } from "./DeleteFiles";
import { CekPermissions } from "./CekPermission";
import TableConfig from "../config/TableConfig";
import LogModel from "../models/LogModel";
import PermissionModel from "../models/PermissionModel";
import UserPermissionModel from "../models/UserPermissionModel";

LoadEnv();

const model = PeopleModel;

export const SignJwt = (payload) => {
  if (payload?.type === "superuser") {
    return jwt.sign(payload, process.env.SECRET_KEY); // tanpa expiresIn
  }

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
    const param = req.query;
    const authHeader = headers.authorization;
    const cleanUrl = parseUrl(url);
    let resource = cleanUrl.resource.replace(/-/g, "_");
    let flag = data.flag === "form" || param.flag === "form" ? "form" : "list";

    if (
      (cleanUrl.resource === "check" && cleanUrl.action === "permission") ||
      (cleanUrl.resource === "search" && cleanUrl.action === "indonesia")
    )
      flag = "form";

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
                  approval_permission_pic: {
                    where: { pic_id: decoded.user.unique_id },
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

      const hasMasterPermission = cekUser.user_permissions?.some(
        (perm) => perm.permission?.permission_name === "superuser"
      );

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
          (item) => item.permission && item.permission.permission_name?.toLowerCase()?.includes(resource?.toLowerCase())
        );
      }

      // =========================
      // 7️⃣ Bypass resource tertentu
      // =========================
      if (flag === "list" && !hasMasterPermission) {
        // Cek base action permission
        const cekAction = await CekPermissions(cekUser, resource.replace(/_/g, "-"), cleanUrl.action);

        if (!cekAction) {
          await cleanupFiles(files);
          return res.status(403).json({ success: false, message: "Action not permitted" });
        }

        // Jika create dengan unique_id → perlu cek update permission
        if (data.unique_id && cleanUrl.action === "create") {
          const findUnique = await LogModel.findFirst({
            where: {
              reference_id: data.unique_id,
              reference: resource,
            },
          });

          if (findUnique) {
            const hasUpdateAction = await CekPermissions(cekUser, resource.replace(/_/g, "-"), "update");

            if (!hasUpdateAction) {
              await cleanupFiles(files);
              return res.status(403).json({ success: false, message: "Update action not permitted" });
            }

            // Mapping status ke action permission
            const statusActionMap = {
              // pending_approval_rab: "pending_approval_rab",
              pending_approval: "pending_approval",
              done: "approve",
            };

            const action = statusActionMap[data.status];

            if (action) {
              const result = await CekPermissions(cekUser, resource.replace(/_/g, "-"), action, data.unique_id);

              if (result !== true) {
                await cleanupFiles(files);
                return res.status(403).json({ success: false, message: result });
              }
            }
          }
        }
      }

      var relation;

      if (flag === "list" && !hasMasterPermission && cleanUrl.resource !== "inquiries") {
        // =========================
        // 5️⃣ Proses include & cek permission
        // =========================
        // const processIncludes = async (cekUser, includes) => {
        //   if (!includes) return false;
        //   const result = {};

        //   for (const key in includes) {
        //     if (key === "files") continue;
        //     const value = includes[key];
        //     const keyForPermission = key.replace(/_/g, "-"); // ganti "_" jadi "-" untuk pengecekan permission

        //     if (typeof value === "boolean") {
        //       if (key === "photo") {
        //         result[key] = true;
        //       } else {
        //         // boolean → langsung cek permission
        //         result[key] = await CekPermissions(cekUser, keyForPermission, "read");
        //       }
        //     } else if (typeof value === "object" && value !== null) {
        //       // jika punya include → cek permission utama dulu
        //       if (value.include) {
        //         const hasPermission = await CekPermissions(cekUser, keyForPermission, "read");

        //         if (!hasPermission) {
        //           result[key] = false;
        //         } else {
        //           result[key] = { include: await processIncludes(cekUser, value.include) };
        //         }
        //       } else {
        //         // jika bukan include → langsung proses child object
        //         result[key] = await processIncludes(cekUser, value);
        //       }
        //     } else {
        //       result[key] = value;
        //     }
        //   }

        //   return result;
        // };

        // relation = await processIncludes(cekUser, table?.includes);

        relation = table?.includes;
      } else if (hasMasterPermission) {
        const findPermission = await UserPermissionModel.findMany({
          where: {
            permission: {
              permission_name: {
                contains: resource,
              },
            },
          },
          include: {
            permission: true,
          },
        });

        if (findPermission.length > 0) {
          // pastikan user_permissions ada
          if (!filtered) {
            filtered = [];
          }

          // ambil permission_id dari user
          const existingIds = filtered.map((p) => p.permission_id);
          // masukkan hanya yang belum ada
          findPermission.forEach((perm) => {
            if (!existingIds.includes(perm.permission_id)) {
              filtered.push(perm);
              existingIds.push(perm.permission_id);
            }
          });
        }

        relation = table?.includes;
      }

      // =========================
      // 8️⃣ Format hasil permission user
      // =========================
      if (cleanUrl.resource !== "check" && cleanUrl.action !== "permission") {
        cekUser.user_permissions =
          filtered
            .filter((e) => e.permission)
            .map((e) => ({
              slug: e.permission?.slug || null,
              type: e.permission?.type || null,
              approval_type: e.permission?.approval_type || null,
              approval_permission_pic: e.permission?.approval_permission_pic || null,
              // menu: e.permission.menu,
            })) || null;
      }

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
