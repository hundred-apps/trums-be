import LogModel from "../models/LogModel";

const ProcessSync = async (reference, reference_id, version, changeItem) => {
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
    if (typeof changeItem[v.key] === "number") {
      // Cek apakah value memiliki desimal (berarti float)
      changeItem[v.key] = v.value.includes(".") ? parseFloat(v.value) : parseInt(v.value);
    } else {
      changeItem[v.key] = v.value;
    }
    changeItem["version"] = 10;

    console.log(v);
  }

  return changeItem;
};

export default ProcessSync;
