import FilesModel from "../models/FilesModel";

export const HelperGetFiles = async (reference, reference_id) => {
  const files = await FilesModel.findMany({
    where: {
      reference,
      reference_id,
    },
  });

  return files;
};
