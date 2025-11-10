import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";
import LogModel from "../models/LogModel";

const checkApprovalStep = (logLength, currentStep, totalSteps) => {
  if (logLength >= totalSteps) return "Sudah di-approve sebelumnya";
  if (logLength < currentStep - 1) return "Belum bisa lanjut, tunggu step sebelumnya";
  return true;
};

export const CekPermissions = async (user, resource, action, reference_id = false) => {
  if (!user.user_permissions) return false;

  // Resource mapping
  const resourceMap = {
    catalogue: "catalogues",
    location: "catalogues",
    menus: "menu",
  };

  // Kasus khusus: catalogues + inventory
  if (resource === "catalogues" && action === "inventory") {
    return user.user_permissions.some((e) =>
      ["catalogues-read", "inventory-read"].some((perm) => e.permission.slug.includes(perm))
    );
  }

  const fixedResource = resourceMap[resource] || resource;

  // Helper function untuk mengurangi duplikasi
  const getApprovalData = async (actionSlug) => {
    const permissionData = user.user_permissions.find((e) =>
      e.permission.slug.includes(`${fixedResource}-${actionSlug}`)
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
  if (action === "approve") {
    if (!reference_id) return false;

    const data = await getApprovalData("approve");
    if (!data) return "action approve not permitted";

    const { permissionData, approvalStep } = data;
    const logs = await LogModel.findMany({
      where: { reference_id, key: "status", value: "done" },
    });

    if (approvalStep.step === 1 || logs.length === permissionData.permission.approval_length - 1) {
      return true;
    }

    return checkApprovalStep(logs.length, approvalStep.step, permissionData.permission.approval_length);
  }

  // Handle action: pending_approval_rab & pending_approval
  if (action === "pending_approval_rab" || action === "pending_approval") {
    if (!reference_id) return false;

    const data = await getApprovalData("approve");
    if (!data) return "action approve not permitted";

    const { approvalStep } = data;

    if (approvalStep.step === 1) return true;

    const logs = await LogModel.findMany({
      where: { reference_id, key: "status", value: action },
    });

    if (logs.length === 0) return true;

    // Logika khusus pending_approval dengan step 2
    if (action === "pending_approval" && approvalStep.step === 2) {
      return logs.length >= approvalStep.step || logs.length === 1 ? "Sudah di-approve sebelumnya" : true;
    }

    // Logika umum pending_approval_rab
    if (action === "pending_approval_rab") {
      return checkApprovalStep(logs.length, approvalStep.step, approvalStep.step);
    }

    return "action approve not permitted";
  }

  // Default: cek base action permission
  return user.user_permissions.some((e) => e?.permission?.slug.includes(`${fixedResource}-${action}`));
};
