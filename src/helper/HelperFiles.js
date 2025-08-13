import FilesModel from "../models/FilesModel";

export const HelperGetFiles = async (reference_id) => {
  const files = await FilesModel.findMany({
    where: {
      reference_id,
    },
  });

  return files;
};
