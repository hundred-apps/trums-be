import { GenerateMd5, GenerateString } from "../libs/HandleGenerate";
import { validateEntity } from "../libs/ValidityEntity";
import { HandleLog } from "../services/Log";

export const processPermission = async (tx, data) => {
  const ucode = await GenerateString();

  // const ucode = await GenerateMd5(`${data.people_id}-${data.permission_id}`);

  const obj = {
    unique_code: ucode,
    people_id: data.people_id,
    permission_id: data.permission_id,
  };

  await validateEntity(tx, "permissions", obj.permission_id, "user permission error : permission");

  const result = await tx.user_permissions.upsert({
    where: { unique_code: ucode },
    create: obj,
    update: obj,
  });

  if (!result) throw new Error(`Failed to upsert ${result}`);

  const insertLog = await new HandleLog({
    reference: "user_permission",
    reference_id: result.unique_code,
    dataLog: obj,
    action: "add",
    version: 1,
    created_by: data.created_by,
  }).create(tx.logs);

  if (!insertLog) throw new Error(`Failed to logs ${insertLog}`);

  return result;
};
