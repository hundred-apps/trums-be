import LogModel from "../models/LogModel";

const ProcessSync = async (reference, reference_id, version, changeItem) => {
  if (reference_id) {
    const log = await LogModel.findMany({
      where: {
        reference: reference,
        reference_id: reference_id.toString(),
        version: {
          equals: version,
        },
      },
      select: {
        key: true,
        value: true,
        version: true,
        reference: true,
        reference_id: true,
      },
    });

    for (const v of log) {
      // Cek apakah value berbentuk angka atau desimal
      if (typeof changeItem[reference][v.key] === "number") {
        changeItem[reference][v.key] = v.value.includes(".") ? parseFloat(v.value) : parseInt(v.value);
      } else {
        changeItem[reference][v.key] = v.value;
      }

      // version diganti berdasarkan parameter
      // changeItem[reference]["version"] = version;
    }

    return changeItem;
  }
};

export default ProcessSync;
