import { ServicesUnits } from "../services/Units";

export const HelperUnit = async (tx, data) => {
  let UpsertUnit;

  if (data.unit_name && !data.unit_id) {
    // Cek apakah unit dengan nama itu sudah ada
    const existingUnit = await tx.units.findFirst({
      where: { name: data.unit_name },
    });

    if (existingUnit) {
      UpsertUnit = existingUnit;
    } else {
      // kalau belum ada, buat baru
      const UnitCreate = await new ServicesUnits({
        name: data.unit_name,
      }).upsert(tx);

      UpsertUnit = UnitCreate.message;
    }
  } else if (data.unit_id) {
    UpsertUnit = await new ServicesUnits({ unique_id: data.unit_id }).get();

    if (!UpsertUnit) {
      if (data.unit_name) {
        // Kalau unit_name ada, buat baru
        const UnitCreate = await new ServicesUnits({
          unique_id: data.unit_id,
          name: data.unit_name,
        }).upsert(tx);

        UpsertUnit = UnitCreate.message;
      } else {
        throw new Error(`Unit dengan ID ${data.unit_id} tidak ditemukan`);
      }
    } else {
      // kalau data.unit_name kosong, pakai dari DB
      data.unit_name = data.unit_name ? data.unit_name : UpsertUnit.name;
    }
  }

  if (UpsertUnit) {
    data.unit_id = UpsertUnit.unique_id;
    data.unit_name = UpsertUnit.name;
    data.unit_version = UpsertUnit.version;
  }

  return UpsertUnit;
};
