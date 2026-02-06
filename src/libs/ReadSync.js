import LogModel from "../models/LogModel";

// versi lama tapi lambat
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

// cache hidup selama 1 request
// const processSyncCache = new Map();

// const ProcessSync1 = async (reference, reference_id, version, changeItem) => {
//   if (!reference_id) return changeItem;

//   const cacheKey = `${reference}`;

//   // 1. Kalau belum pernah fetch reference ini → fetch semua
//   if (!processSyncCache.has(cacheKey)) {
//     const logs = await LogModel.findMany({
//       where: {
//         reference,
//         reference_id,
//       },
//       select: {
//         key: true,
//         value: true,
//         version: true,
//         reference_id: true,
//       },
//     });

//     // group by reference_id + version
//     const grouped = new Map();

//     for (const log of logs) {
//       const key = `${log.reference_id}_${log.version}`;
//       if (!grouped.has(key)) grouped.set(key, []);
//       grouped.get(key).push(log);
//     }

//     processSyncCache.set(cacheKey, grouped);
//   }

//   // 2. Ambil dari cache
//   const groupedLogs = processSyncCache.get(cacheKey);
//   const mapKey = `${reference_id}_${version}`;
//   const logs = groupedLogs.get(mapKey);

//   if (!logs) return changeItem;

//   // 3. Apply ke object
//   for (const v of logs) {
//     changeItem[reference][v.key] = !isNaN(v.value) ? Number(v.value) : v.value;
//   }

//   return changeItem;
// };

export default ProcessSync;
