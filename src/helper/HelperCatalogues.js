import { ServiceBrands } from "../services/Brands";
import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";

export const HelperCatalogue = async (tx, data, type = "item") => {
  let UpsertCatalogue;

  if (data.catalogue_name && !data.catalogue_id) {
    // Cek apakah nama catalogue sudah ada
    var where = { name: data.catalogue_name };

    if (data.catalogue_sn) {
      where.sn = data.catalogue_sn;
    }

    const existingCatalogue = await tx.catalogues.findFirst({
      where: where,
    });

    if (data.catalogue_brand_name && !data.catalogue_brand_id) {
      var dataBrands = {
        name: data.catalogue_brand_name,
        created_by: data.created_by,
      };

      const upsert = await new ServiceBrands(dataBrands).upsert(tx);
      if (!upsert.success) throw new Error("error upsert brands");

      data.catalogue_brand_id = upsert.message.unique_id;
    }

    if (existingCatalogue) {
      // kalau sudah ada, pakai yang existing
      UpsertCatalogue = existingCatalogue;
    } else {
      // kalau belum ada, buat baru
      const Upsert = await new CatalogueExample({
        type: type,
        name: data.catalogue_name,
        sn: data.catalogue_sn ?? null,
        description: data.catalogue_description ?? null,
        brand_id: data.catalogue_brand_id ?? null,
        catalogue_substitutions_id: data.catalogue_substitutions_id ?? null,
        created_by: data.created_by,
      }).upsert(tx);

      if (!Upsert.success) throw new Error("error upsert catalogue : " + Upsert.message);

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
          sn: data.catalogue_sn ?? null,
          description: data.catalogue_description ?? null,
          brand_id: data.catalogue_brand_id ?? null,
          catalogue_substitutions_id: data.catalogue_substitutions_id ?? null,
          created_by: data.created_by,
        }).upsert(tx);

        if (!Upsert.success) throw new Error("error upsert catalogue : " + Upsert.message);

        UpsertCatalogue = Upsert.message;
      } else {
        throw new Error(`catalogue dengan ID ${data.catalogue_id} tidak ditemukan`);
      }
    }
  }

  if (UpsertCatalogue) {
    if (type === "item") {
      data.catalogue_id = UpsertCatalogue.unique_id;
      data.catalogue_name = UpsertCatalogue.name;
      data.catalogue_version = UpsertCatalogue.version;
    } else if (type === "place") {
      data.location_id = UpsertCatalogue.unique_id;
      data.location_name = UpsertCatalogue.name;
      data.location_version = UpsertCatalogue.version;
    }
  }

  delete data.catalogue_sn;
  delete data.catalogue_substitutions_id;
  delete data.catalogue_brand_id;
  delete data.catalogue_brand_name;
  delete data.catalogue_description;

  return UpsertCatalogue;
};

export const HelperContacts = async (tx, data, type) => {
  let upsertContact;
  var vendor_id;
  var vendor_name;

  if (type === "customer") {
    vendor_id = data.customer_id ?? null;
    vendor_name = data.customer_name ?? null;
  } else if (type === "vendor") {
    vendor_id = data.vendor_id ?? null;
    vendor_name = data.vendor_name ?? null;
  }

  if (vendor_name && !vendor_id) {
    // Cek apakah nama catalogue sudah ada
    const existingContacts = await tx.contacts.findFirst({
      where: { name: vendor_name },
    });

    if (existingContacts) {
      // kalau sudah ada, pakai yang existing
      upsertContact = existingContacts;
    } else {
      // kalau belum ada, buat baru
      const Upsert = await new ServiceContact({
        name: vendor_name,
        created_by: data.created_by,
      }).upsert(tx);

      upsertContact = Upsert.message;
    }
  } else if (vendor_id) {
    upsertContact = await new ServiceContact({
      unique_id: vendor_id,
    }).get();

    if (!upsertContact) {
      if (vendor_name) {
        // Kalau vendor_name ada, buat baru
        const Upsert = await new ServiceContact({
          unique_id: vendor_id,
          name: vendor_name,
          created_by: data.created_by,
        }).upsert(tx);

        upsertContact = Upsert.message;
      } else {
        throw new Error(`contact dengan ID ${vendor_id} tidak ditemukan`);
      }
    }
  }

  if (upsertContact) {
    if (type === "customer") {
      data.customer_id = upsertContact.unique_id;
      data.customer_name = upsertContact.name;
      data.customer_version = upsertContact.version;
    } else if (type === "vendor") {
      data.vendor_id = upsertContact.unique_id;
      data.vendor_name = upsertContact.name;
      data.vendor_version = upsertContact.version;
    }
  }

  return upsertContact;
};
