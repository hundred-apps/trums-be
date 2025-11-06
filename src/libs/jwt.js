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

    // Validasi token
    if (!authHeader) {
      await cleanupFiles(files);
      return res.status(401).json({ success: false, message: "Token not provided" });
    }

    // Handle special case untuk search
    // if (cleanUrl.resource === "search") {
    //   cleanUrl.resource = data.table;
    //   cleanUrl.action = "read";
    // }

    const table = await TableConfig[cleanUrl.resource];

    const token = authHeader.split(" ")[1];

    jwt.verify(token, process.env.SECRET_KEY, async (err, decoded) => {
      if (err) {
        await cleanupFiles(files);
        return res.status(401).json({ success: false, message: "Failed to authenticate token", error: err });
      }

      // Cek user dan permissions
      const cekUser = await model.findUnique({
        where: { unique_id: decoded.user.unique_id },
        include: {
          user_permissions: {
            // where: { permission: { permission_name: { contains: cleanUrl.resource } } },
            include: {
              permission: {
                include: {
                  menu: {
                    select: { unique_id: true, name: true, parent_id: true, route: true, icon: true, order: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!cekUser) {
        await cleanupFiles(files);
        return res.status(404).json({ success: false, message: "user not found" });
      }

      // if (table) {
      //   for (const key in table.includes) {
      //     if (key !== "files") {
      //       const cekAction = CekPermissions(cekUser, key, "read");
      //       table.includes[key] = cekAction; // ubah value-nya
      //     }
      //   }
      // }

      // console.log(table.includes);

      const filtered = cekUser.user_permissions.filter(
        (item) =>
          item.permission && item.permission.permission_name?.toLowerCase().includes(cleanUrl.resource.toLowerCase())
      );

      // Bypass permission check untuk resource tertentu
      // const bypassResources = ["permission", "menu", "people"];
      const bypassResources = ["inquiries"];
      if (bypassResources.includes(cleanUrl.resource)) {
        // Cek base action permission
        const cekAction = CekPermissions(cekUser, cleanUrl.resource, cleanUrl.action);

        if (!cekAction) {
          await cleanupFiles(files);
          return res.status(403).json({ success: false, message: "action not permitted" });
        }

        // Cek update permission jika create dengan unique_id
        if (data.unique_id && cleanUrl.action === "create") {
          const hasUpdateAction = CekPermissions(cekUser, cleanUrl.resource, "update");

          if (!hasUpdateAction) {
            await cleanupFiles(files);
            return res.status(403).json({ success: false, message: "update action not permitted" });
          }
        }
      }

      // Format permissions
      cekUser.user_permissions =
        filtered
          .filter((e) => e.permission)
          .map((e) => ({ name: e.permission?.slug || null, menu: e.permission.menu })) || null;

      req.result_token = cekUser;
      next();
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
};
