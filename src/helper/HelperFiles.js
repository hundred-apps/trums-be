import FilesModel from "../models/FilesModel";

export const HelperGetFiles = async (reference, reference_id, tx) => {
  const model = tx ? tx.files : FilesModel;

  const files = await model.findMany({
    where: {
      AND: [
        {
          reference: reference,
        },
        {
          reference_id: reference_id,
        },
      ],
    },
  });

  return files;
};
