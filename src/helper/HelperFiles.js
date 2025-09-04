import { DeleteFiles } from "../libs/DeleteFiles";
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

export const HelperDeleteFiles = async (reference, reference_id) => {
  const model = FilesModel;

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

  if (files && files.length > 0) {
    for (const e of files) {
      const test = await model.delete({ where: { unique_id: e.unique_id } });
      const deleteImages = await DeleteFiles(e.filename);
    }
  }

  return files;
};
