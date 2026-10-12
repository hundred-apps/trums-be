import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";
import LogModel from "../models/LogModel";

export const CekPermissions = async (user, resource, action, body, reference_id = false, isSuperuser = false) => {
  if (!user.user_permissions) return false;

  // Resource mapping
  const resourceMap = {
    catalogue: "catalogues",
    location: "catalogues",
    menus: "menu",
  };

  // handle checker
  if (body?.status_cek) {
    return user.user_permissions.some((e) =>
      ["canvassing-rab-checker"].some((perm) => e.permission.slug.includes(perm)),
    );
  }

  // Kasus khusus: catalogues + inventory
  if (resource === "catalogues" && action === "inventory") {
    return user.user_permissions.some((e) =>
      ["catalogues-read", "inventory-read"].some((perm) => e.permission.slug.includes(perm)),
    );
  } else if (resource === "pricetag-item" && action === "read") {
    return user.user_permissions.some((e) => ["pricetag-read"].some((perm) => e.permission.slug.includes(perm)));
  } else if (resource === "canvassing-item" && action === "read") {
    return user.user_permissions.some((e) => ["canvassing-read"].some((perm) => e.permission.slug.includes(perm)));
  } else if (resource === "item-request" && action === "read") {
    return user.user_permissions.some((e) => ["inquiries-read"].some((perm) => e.permission.slug.includes(perm)));
  } else if (resource === "import" && action === "penawaran") {
    return user.user_permissions.some((e) =>
      ["pricetag-create", "pricetag-update"].some((perm) => e.permission.slug.includes(perm)),
    );
  } else if (resource === "documents" && action === "create") {
    return user.user_permissions.some((e) =>
      ["invoices-create", "invoices-update", "bills-create", "bills-update"].some((perm) =>
        e.permission.slug.includes(perm),
      ),
    );
  } else if (resource === "canvassing-vendor" && action === "delete") {
    return user.user_permissions.some((e) =>
      ["canvassing-create", "canvassing-update"].some((perm) => e.permission.slug.includes(perm)),
    );
  }

  if (resource === "statistic") {
    return user.user_permissions.some((e) =>
      [
        "brands-read",
        "inventories-read",
        "inventory-movement-read",
        "canvassing-read",
        "inquiries-read",
        "pricetag-read",
        "purchase-order-read",
        "invoices-read",
      ].some((perm) => e.permission.slug.includes(perm)),
    );
  }

  const fixedResource = resourceMap[resource] || resource;

  // Helper function untuk mengurangi duplikasi
  const getApprovalData = async (actionSlug) => {
    const permissionData = user.user_permissions.find((e) =>
      e.permission.slug.includes(`${fixedResource}-${actionSlug}`),
    );

    if (!permissionData) return null;

    const approvalStep = await ApprovalPermissionPic.findFirst({
      where: {
        pic_id: user.unique_id,
        permission_id: permissionData.permission_id,
      },
    });

    return { permissionData, approvalStep };
  };

  // Handle action: approve
  if (action === "approve" || action === "pending_approval") {
    if (!reference_id) return false;

    const logs = await LogModel.findFirst({
      where: { reference_id, key: "status" },
      orderBy: { created_at: "desc" },
    });

    if (!logs || logs.value === "draft") return true;

    // Handle action: pending_approval_rab & pending_approval
    if (action === "done" || action === "pending_approval") {
      if (!reference_id) return false;

      const data = await getApprovalData("approve");
      if (!data) return "action approve not permitted";

      // jika parallel, langsung return true
      if (data.permissionData.permission.approval_type === "parallel") return true;

      const { approvalStep } = data;

      // Logika khusus pending_approval dengan step 2
      if (logs.value === "pending_approval_rab" || logs.value === "rab") {
        if (approvalStep.step === 1) {
          return true;
        } else {
          return "action approve not permitted";
        }
      } else if (logs.value === "pending_approval") {
        if (approvalStep.step === 2) {
          return true;
        } else {
          return "action approve not permitted";
        }
      } else {
        return "action not found";
      }
    } else {
      return "action not found";
    }
  }

  // Default: cek base action permission
  return user.user_permissions.some((e) => {
    const slug = e?.permission?.slug;

    // kasus khusus: item-request-read bisa digantikan oleh inquiries-read
    if (`${fixedResource}-${action}` === "item-request-create") {
      if (slug === "inquiries-create") return true;
    } else if (`${fixedResource}-${action}` === "item-request-read") {
      if (slug === "inquiries-read") return true;
    } else if (`${fixedResource}-${action}` === "item-request-delete") {
      if (slug === "inquiries-delete") return true;
    }

    // cek slug normal
    const target = `${fixedResource}-${action}`;

    // cek gabungan permission
    const permissionAlias = {
      "item-request": "inquiries",
      catalogues: "canvassing",
      "canvassing-vendor": "canvassing",
      bills: "invoices",
      invoice: "bills",
      // tambahkan pasangan lainnya di sini
    };

    return user.user_permissions.some((e) => {
      const slug = e?.permission?.slug;
      if (!slug) return false;

      // Normal target, misal "invoice-read"
      const targetBase = target.split("-")[0]; // "invoice"
      const targetAction = target.split("-")[1]; // "read"

      // Base slug user
      const slugBase = slug.split("-")[0]; // "invoices"
      const slugAction = slug.split("-")[1]; // "read"

      // Bila action cocok dan base mirip (contoh: invoice ~ invoices)
      const baseSimilar = slugBase === targetBase || slugBase === targetBase + "s" || slugBase + "s" === targetBase;

      if (baseSimilar && slugAction === targetAction) {
        return true;
      }

      // Alias resource
      const aliasResource = permissionAlias[fixedResource];

      if (aliasResource) {
        const aliasTarget = `${aliasResource}-${action}`;
        const aliasBase = aliasResource;
        const slugBase2 = slug.split("-")[0];

        const aliasSimilar = slugBase2 === aliasBase || slugBase2 === aliasBase + "s" || slugBase2 + "s" === aliasBase;

        if (aliasSimilar && slugAction === targetAction) {
          return true;
        }
      }

      return false;
    });
  });
};
