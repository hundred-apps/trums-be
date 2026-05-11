import { ServiceContact } from "../services/Contact";

export const UpsertContactPic = async (tx, data) => {
  const upsertPic = await new ServiceContact(data).upsert(tx);
  if (!upsertPic.success) throw new Error("error upsert PIC");

  return upsertPic;
};
