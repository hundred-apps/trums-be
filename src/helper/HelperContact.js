import { ServiceContact } from "../services/Contact";

export const UpsertContactPic = async (tx, data) => {
  delete data.id;

  const upsertPic = await new ServiceContact(data).upsert(tx);

  if (!upsertPic.success) throw new Error("error upsert PIC");

  return upsertPic;
};
