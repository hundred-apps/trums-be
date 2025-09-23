import { CatalogueExample } from "../services/Catalogues";

export const HelperCatalogue = async (tx, data, type = "item") => {
  let UpsertCatalogue;

  if (data.catalogue_name && !data.catalogue_id) {
    // Cek apakah nama catalogue sudah ada
    const existingCatalogue = await tx.catalogues.findFirst({
      where: { name: data.catalogue_name },
    });

    if (existingCatalogue) {
      // kalau sudah ada, pakai yang existing
      UpsertCatalogue = existingCatalogue;
    } else {
      // kalau belum ada, buat baru
      const Upsert = await new CatalogueExample({
        type: type,
        name: data.catalogue_name,
        created_by: data.created_by,
      }).upsert(tx);

      UpsertCatalogue = Upsert.message;
    }
  } else if (data.catalogue_id) {
    UpsertCatalogue = await new CatalogueExample({
      unique_id: data.catalogue_id,
    }).get();

    if (!UpsertCatalogue) {
      if (data.catalogue_name) {
        // Kalau catalogue_name ada, buat baru
        const Upsert = await new CatalogueExample({
          unique_id: data.catalogue_id,
          name: data.catalogue_name,
          type: type,
          created_by: data.created_by,
        }).upsert(tx);

        UpsertCatalogue = Upsert.message;
      } else {
        throw new Error(`catalogue dengan ID ${data.catalogue_id} tidak ditemukan`);
      }
    }
  }

  if (UpsertCatalogue) {
    data.catalogue_id = UpsertCatalogue.unique_id;
    data.catalogue_name = UpsertCatalogue.name;
    data.catalogue_version = UpsertCatalogue.version;
  }

  return UpsertCatalogue;
};
