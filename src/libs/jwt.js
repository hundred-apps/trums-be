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
import PeopleDevicesModel from "../models/PeopleDevicesModel";
import { InsertPeopleDevices } from "../helper/HelperPeopleDevices";
import ps from "../models/PrismaModel";
import { ServicesPeopleDevices } from "../services/PeopleDevices";
import CanvassingModel from "../models/scm/CanvassingModel";

LoadEnv();

const model = PeopleModel;

export const SignJwt = (payload) => {
  delete payload.user.photo;
  delete payload.user.fcm_token;
  delete payload.user.platforms;

  if (payload?.type === "superuser") {
    const token = jwt.sign(payload, process.env.SECRET_KEY);

    return {
      token,
      expired_at: null, // tidak ada exp
    };
  }

  const token = jwt.sign(payload, process.env.SECRET_KEY, {
    expiresIn: "7d",
  });

  // decode tanpa verify (aman karena token baru dibuat)
  const decoded = jwt.decode(token);

  return {
    token,
    expired_at: decoded.exp, // langsung ambil dari JWT
  };
};

// Helper function untuk cleanup files
const cleanupFiles = async (files) => {
  if (files) {
    await Promise.all(files.map((file) => DeleteFiles(file.filename)));
  }
};

export const VerifyToken = ({ permissionAction } = {}) => async (req, res, next) => {
  try {
    const { url, body, headers, files } = req;
    const param = req.query;
    const authHeader = headers.authorization;
    const cleanUrl = parseUrl(permissionAction ? req.path : url);
    let resource = cleanUrl.resource?.replace(/-/g, "_");

    var flag =
      body.flag === "form" ||
      param.flag === "form" ||
      (cleanUrl.resource === "canvassing-pending" && cleanUrl.action === "approval") ||
      (cleanUrl.resource === "canvassing" && cleanUrl.action === "vendor") ||
      (cleanUrl.resource === "check" && cleanUrl.action === "permission") ||
      (cleanUrl.resource === "search" && cleanUrl.action === "indonesia") ||
      (cleanUrl.resource === "people" && cleanUrl.action === "logout") ||
      (cleanUrl.resource === "people" && cleanUrl.action === "refresh") ||
      (cleanUrl.resource === "item-request-trail" && cleanUrl.action === "read") ||
      (cleanUrl.resource === "documents" && cleanUrl.action === "create")
        ? "form"
        : "list";

    if (permissionAction) flag = "list";

    if (!authHeader) {
      await cleanupFiles(files);
      return res.status(401).json({ success: false, message: "Token not provided" });
    }

    // Handle "search"
    if (resource === "search") {
      resource = body.table;
      cleanUrl.action = "read";

      if (resource === "item_request_trail" || resource === "canvassing_vendor") {
        flag = "form";
      }
    }

    const table = TableConfig[resource];
    const token = authHeader.split(" ")[1];

    const refeshUrl = resource + "-" + cleanUrl.action;
    var payload;

    jwt.verify(token, process.env.SECRET_KEY, async (err, decoded) => {
      if (err) {
        if (err.name === "TokenExpiredError" && refeshUrl === "people-refresh") {
          // ✅ ambil payload walaupun expired
          payload = jwt.decode(token);
          decoded = payload;
        } else {
          await cleanupFiles(files);
          return res.status(401).json({
            success: false,
            message: "Failed to authenticate token",
            error: err,
          });
        }
      }

      const cekUserDevice = await PeopleDevicesModel.findFirst({
        where: {
          people_id: decoded.user.unique_id,
          // platform: decoded.user.platform,
          identifier: decoded.user.identifier,
        },
      });

      // if (!cekUserDevice?.access_token) {
      //   return res.status(401).json({ success: false, message: "please login" });
      // }

      if (cekUserDevice === null) {
        return res.status(401).json({ success: false, message: "user berbeda" });
      }

      // ==== GET USER ====
      const cekUser = await model.findUnique({
        where: { unique_id: decoded.user.unique_id },
        include: {
          user_permissions: {
            include: {
              permission: {
                include: {
                  menu: {
                    select: { unique_id: true, name: true, parent_id: true, route: true, icon: true, order: true },
                  },
                  approval_permission_pic: { where: { pic_id: decoded.user.unique_id } },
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

      const hasMaster = cekUser.user_permissions?.some((p) => p.permission?.permission_name === "superuser");

      // ==== FILTER PERMISSIONS ====
      const normalize = (str) =>
        str
          ?.toLowerCase()
          .trim()
          .replace(/(es|s)$/, ""); // hapus s atau es di akhir

      const filterName = (n) => {
        if (!n || !resource) return false;
        return normalize(n)?.includes(normalize(resource));
      };

      let filtered =
        cleanUrl.resource === "catalogues" && cleanUrl.action === "inventory"
          ? cekUser.user_permissions.filter(
              (p) =>
                p.permission &&
                ["catalogues", "inventory"].some((x) => p.permission.permission_name?.toLowerCase()?.includes(x)),
            )
          : cekUser.user_permissions.filter((p) => p.permission && filterName(p.permission.permission_name));

      // ==== CHECK PERMISSION ACTION ====
      if (flag === "list" && !hasMaster) {
        const permissionResource = resource.replace(/_/g, "-");
        const baseAllowed = permissionAction
          ? cekUser.user_permissions.some(({ permission }) => permission?.slug === `${permissionResource}-${permissionAction}`)
          : await CekPermissions(cekUser, permissionResource, cleanUrl.action, body);

        if (!baseAllowed) {
          await cleanupFiles(files);
          return res.status(403).json({ success: false, message: "Action not permitted" });
        }

        let AllowChecker = false;
        if (body?.status_cek) {
          const ceker = await cekUser.user_permissions.some((e) =>
            ["canvassing-rab-checker"].some((perm) => e.permission.slug.includes(perm)),
          );

          if (!ceker) {
            return res.status(403).json({ success: false, message: "checker action not permitted" });
          } else {
            AllowChecker = true;
          }
        }

        // Update check based on unique_id
        if (body.unique_id && cleanUrl.action === "create" && !AllowChecker) {
          const exists = await LogModel.findFirst({ where: { reference_id: body.unique_id, reference: resource } });

          if (exists) {
            const allowUpdate = await CekPermissions(cekUser, resource.replace(/_/g, "-"), "update");
            if (!allowUpdate) {
              await cleanupFiles(files);
              return res.status(403).json({ success: false, message: "Update action not permitted" });
            }

            const statusMap = { pending_approval: "pending_approval", done: "approve" };
            const action = statusMap[body.status];

            if (action) {
              const result = await CekPermissions(cekUser, resource.replace(/_/g, "-"), action, body.unique_id);
              let cekStatus = false;

              if (body.unique_id && resource === "canvassing") {
                const find = await CanvassingModel.findUnique({
                  where: {
                    unique_id: body.unique_id,
                  },
                  select: {
                    status: true,
                  },
                });

                if (find && body.status === "done" && find.status !== "done") {
                  cekStatus = true;
                }
              }

              // Handle permission approval
              if (body.unique_id && cekStatus && result !== true) {
                await cleanupFiles(files);

                return res.status(403).json({
                  success: false,
                  message: "Anda tidak memiliki permission untuk approve canvassing",
                });
              }
            }
          }
        }
      }

      // ==== MASTER USER: AUTO-INJECT PERMISSIONS ====
      let relation = table?.includes;

      if (hasMaster) {
        const perms = await PermissionModel.findMany({
          where: { permission_name: { contains: resource } },
          include: { approval_permission_pic: { where: { pic_id: decoded.user.unique_id } } },
        });

        if (perms.length) {
          const existing = new Set(filtered.map((p) => p.permission?.unique_id));
          filtered = [
            ...filtered,
            ...perms.filter((p) => !existing.has(p.unique_id)).map((p, i) => ({ id: i, permission: p })),
          ];
        }
      }

      // ==== FORMAT RETURN PERMISSIONS ====
      if (!(cleanUrl.resource === "check" && cleanUrl.action === "permission")) {
        cekUser.user_permissions = filtered.map((e) => ({
          slug: e.permission?.slug,
          type: e.permission?.type,
          approval_type: e.permission?.approval_type,
          approval_permission_pic: e.permission?.approval_permission_pic,
        }));
      }

      // ==== NEXT ====
      if (flag) delete body.flag;
      req.result_token = cekUser;
      req.relation = relation || [];
      req.token = token;
      if (hasMaster) req.isSuperuser = true;

      return next();
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

export const RefreshToken = async (token, type) => {
  try {
    const decoded = jwt.decode(token);

    const cekUserDevice = await PeopleDevicesModel.findFirst({
      where: {
        people_id: decoded.user.unique_id,
        identifier: decoded.user.identifier,
      },
    });

    if (!cekUserDevice) {
      return { success: false, message: "token not found" };
    }

    let DataJwt = {
      unique_id: decoded.user.unique_id ?? null,
      unique_code: decoded.user.unique_code ?? null,
      gid: decoded.user.gid ?? null,
      photo: decoded.user.photo ?? null,
    };

    DataJwt = {
      ...DataJwt,
      platform: cekUserDevice.platform,
      fcm_token: cekUserDevice.fcm_token,
      identifier: cekUserDevice.identifier,
    };

    const refreshToken = await SignJwt({
      app: "trums",
      user: DataJwt,
      type: type ?? "basic",
    });

    const device = await ps.$transaction(async (tx) => {
      const dataDevices = {
        unique_id: cekUserDevice.unique_id,
        access_token: refreshToken.token,
      };

      const updateDevices = await new ServicesPeopleDevices(dataDevices).upsert(tx);

      if (!updateDevices.success) throw new Error("Error update token");

      return refreshToken;
    });

    return device;
  } catch (error) {
    return { success: false, error: error.message };
  }
};
