import Elastic from "../config/ElasticSearch";

const ENTITY_REGISTRY = {
  inquiries: {
    idField: "id",
    transform: (data) => ({
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      date: data.date,
      status: data.status,
      description: data.description ?? null,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      people: data.people
        ? {
            name: data.people.name ?? null,
            phone: data.people.phone ?? null,
          }
        : null,
      address: data.address ?? null,
      item_request: Array.isArray(data.item_request)
        ? data.item_request.map((item) => ({
            catalogue_id: item.catalogue_id,
            catalogue_name: item.catalogue_name,
            catalogue_version: item.catalogue_version,
            sn: item.sn ?? null,
            unit_id: item.unit_id,
            unit_name: item.unit_name,
            unit_version: item.unit_version,
            request_qty: item.request_qty,
          }))
        : [],
      request_to: data.request_to
        ? {
            unique_id: data.request_to.unique_id,
            unique_code: data.request_to.unique_code,
            name: data.request_to.name ?? null,
            email: data.request_to.email ?? null,
            phone: data.request_to.phone ?? null,
            title: data.request_to.title ?? null,
            tags: data.request_to.tags ?? null,
          }
        : null,
      request_by: data.request_by ?? null,
    }),
  },

  item_request: {
    idField: "id",
    transform: (data, context) => ({
      unique_id: data.unique_id,
      catalogue_id: data.catalogue_id,
      catalogue_name: data.catalogue_name,
      catalogue_version: data.catalogue_version,
      inventory_id: data.inventory_id ?? null,
      inventory_version: data.inventory_version ?? null,
      sn: data.sn ?? null,
      unit_id: data.unit_id,
      unit_name: data.unit_name,
      unit_version: data.unit_version,
      description: data.description ?? null,
      inquiry_id: data.inquiry_id,
      inquiry_version: data.inquiry_version,
      request_qty: data.request_qty,
      approved_qty: data.approved_qty,
      rejected_qty: data.rejected_qty,
      remaining_qty: data.remaining_qty,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      // catalogue & inventory nested object dari Prisma sengaja TIDAK
      // disimpan ke ES — sudah cukup terwakili oleh catalogue_id/catalogue_name
      // dan inventory_id di atas.
      inquiry: context
        ? {
            unique_id: context.unique_id,
            unique_code: context.unique_code,
            date: context.date,
            description: context.description ?? null,
            status: context.status,
            priority: context.priority,
            type: context.type,
            request_to_id: context.request_to_id ?? null,
            address_id: context.address_id ?? null,
            created_at: context.created_at,
            created_by: context.created_by,
            updated_at: context.updated_at,
            version: context.version,
            request_to: context.request_to
              ? {
                  unique_id: context.request_to.unique_id,
                  unique_code: context.request_to.unique_code,
                  name: context.request_to.name ?? null,
                  email: context.request_to.email ?? null,
                  phone: context.request_to.phone ?? null,
                  website: context.request_to.website ?? null,
                }
              : null,
            request_by: context.request_by ?? null,
          }
        : null,
      people: context?.people
        ? {
            name: context.people.name ?? null,
            phone: context.people.phone ?? null,
          }
        : null,
    }),
  },

  canvassing: {
    idField: "id",
    transform: (data) => ({
      id: data.id,
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      source_document: data.source_document,
      description: data.description,
      status: data.status,
      address: data.address,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      source: data.source
        ? {
            unique_id: data.source.unique_id,
            unique_code: data.source.unique_code,
            request_to: data.source.request_to
              ? {
                  unique_id: data.source.request_to.unique_id,
                  unique_code: data.source.request_to.unique_code,
                  name: data.source.request_to.name,
                  email: data.source.request_to.email,
                  phone: data.source.request_to.phone,
                  website: data.source.request_to.website,
                }
              : null,
            request_by: data.source.request_by
              ? {
                  unique_id: data.source.request_by.unique_id,
                  unique_code: data.source.request_by.unique_code,
                  name: data.source.request_by.name,
                  email: data.source.request_by.email,
                  phone: data.source.request_by.phone,
                  website: data.source.request_by.website,
                }
              : null,
          }
        : null,
      people: data.people
        ? {
            name: data.people.name,
            phone: data.people.phone,
          }
        : null,
    }),
  },

  canvassing_item: {
    idField: "id",
    transform: (data, context) => ({
      id: data.id,
      unique_id: data.unique_id,
      catalogue_id: data.catalogue_id,
      catalogue_name: data.catalogue_name,
      catalogue_version: data.catalogue_version,
      unit_id: data.unit_id,
      unit_name: data.unit_name,
      unit_version: data.unit_version,
      quantity: data.quantity,
      type_item: data.type_item,
      unit_selling_price: data.unit_selling_price,
      total_selling_price: data.total_selling_price,

      canvassing: context
        ? {
            unique_id: context.unique_id,
            unique_code: context.unique_code,
            source_document: context.source_document,
            status: context.status,
          }
        : null,

      canvassing_vendor:
        data.canvassing_vendor?.map((vendor) => ({
          canvassing_item_id: vendor.canvassing_item_id,
          canvassing_item_version: vendor.canvassing_item_version,
          quantity: vendor.quantity,
          unit_id: vendor.unit_id,
          unit_name: vendor.unit_name,
          unit_price: vendor.unit_price,
          unit_version: vendor.unit_version,
          total_price: vendor.total_price,
          total_selling_price: vendor.total_selling_price,
          selling_price: vendor.selling_price,
          status: vendor.status,
          vendor: vendor.vendor
            ? {
                unique_id: vendor.vendor.unique_id,
                name: vendor.vendor.name,
                email: vendor.vendor.email,
                phone: vendor.vendor.phone,
                tags: vendor.vendor.tags,
              }
            : null,
        })) ?? [],
    }),
  },

  contacts: {
    idField: "id",
    transform: (data) => ({
      id: data.id,
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      parent_id: data.parent_id,
      parent_version: data.parent_version,
      ownership: data.ownership,
      is_personal: data.is_personal,
      is_company: data.is_company,
      internal_id: data.internal_id,
      name: data.name,
      email: data.email,
      phone: data.phone,
      tax_id: data.tax_id,
      website: data.website,
      title: data.title,
      tags: data.tags,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      people_internal: data.people_internal,
    }),
  },

  pricetag: {
    idField: "unique_id",
    transform: (data) => ({
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      type: data.type,
      name: data.name,
      subject: data.subject,
      location_id: data.location_id,
      reference: data.reference,
      reference_id: data.reference_id,
      reference_version: data.reference_version,
      start_date: data.start_date,
      end_date: data.end_date,
      owner_id: data.owner_id,
      note: data.note,
      category: data.category,
      to_id: data.to_id,
      to_version: data.to_version,
      pic_id: data.pic_id,
      pic_name: data.pic_name,
      pic_version: data.pic_version,
      version: data.version,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      owner: data.owner
        ? {
            unique_id: data.owner.unique_id,
            unique_code: data.owner.unique_code,
            name: data.owner.name,
          }
        : null,

      to: data.to
        ? {
            unique_id: data.to.unique_id,
            unique_code: data.to.unique_code,
            name: data.to.name,
          }
        : null,
      pricetag_item:
        data.pricetag_item?.map((item) => ({
          catalogue_id: item.catalogue_id,
          catalogue_name: item.catalogue_name,
          sn: item.sn,
          unit_id: item.unit_id,
          unit_name: item.unit_name,
          unit_version: item.unit_version,
          quantity: item.quantity,
          price: item.price,
          catalogue: item.catalogue
            ? {
                unique_id: item.catalogue.unique_id,
                unique_code: item.catalogue.unique_code,
                name: item.catalogue.name,
              }
            : null,
        })) ?? null,
      people: data.people
        ? {
            name: data.people.name,
            phone: data.people.phone,
          }
        : null,
    }),
  },

  pricetag_item: {
    idField: "unique_id",
    transform: (data, context) => ({
      unique_id: data.unique_id,
      tag_id: data.tag_id,
      catalogue_id: data.catalogue_id,
      catalogue_version: data.catalogue_version,
      unit_id: data.unit_id,
      unit_name: data.unit_name,
      reference: data.reference ?? null,
      reference_id: data.reference_id ?? null,
      price: data.price,
      quantity: data.quantity,
      note: data.note ?? null,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      catalogue: data.catalogue
        ? {
            unique_id: data.catalogue.unique_id,
            unique_code: data.catalogue.unique_code,
            name: data.catalogue.name,
            description: data.catalogue.description ?? null,
            type: data.catalogue.type,
            is_asset: data.catalogue.is_asset,
            brand: data.catalogue.brand
              ? {
                  name: data.catalogue.brand.name,
                }
              : null,
          }
        : null,
      pricetag: context
        ? {
            unique_id: context.unique_id,
            unique_code: context.unique_code,
            reference: context.reference,
            category: context.category,
            type: context.type,
            name: context.name,
            subject: context.subject,
            note: context.note,
            pic_name: context.pic_name,
            start_date: context.start_date,
            end_date: context.end_date,

            owner: context.owner
              ? {
                  unique_id: context.owner.unique_id,
                  unique_code: context.owner.unique_code,
                  name: context.owner.name,
                }
              : null,

            to: context.to
              ? {
                  unique_id: context.to.unique_id,
                  unique_code: context.to.unique_code,
                  name: context.to.name,
                }
              : null,
          }
        : null,

      people: data?.people
        ? {
            name: data.people.name ?? null,
            phone: data.people.phone ?? null,
          }
        : null,
    }),
  },
};

async function syncSingleDocument(index, action, data, context) {
  const entity = ENTITY_REGISTRY[index];

  if (!entity) {
    console.error(`[ES Sync] Index "${index}" belum terdaftar di ENTITY_REGISTRY.`);
    return false;
  }

  const rawId = data?.[entity.idField];
  if (!rawId) {
    console.error(`[ES Sync] Gagal sync ke index "${index}": field '${entity.idField}' tidak ditemukan pada data.`);
    return false;
  }

  const documentId = String(rawId);

  try {
    if (action === "add" || action === "update") {
      const document = entity.transform(data, context);

      // console.log(document);

      await Elastic.update({
        index,
        id: documentId,
        doc: document,
        doc_as_upsert: true,
      });
    } else if (action === "delete") {
      await Elastic.delete({
        index,
        id: documentId,
      });
    } else {
      console.warn(`[ES Sync] Action "${action}" tidak dikenali untuk index "${index}".`);
      return false;
    }

    return true;
  } catch (error) {
    // Khusus delete: kalau document memang sudah tidak ada (404), anggap sukses
    if (action === "delete" && error?.meta?.statusCode === 404) {
      return true;
    }

    console.error(
      `[ES Sync] Gagal sync index="${index}" id=${documentId} action="${action}":`,
      error?.meta?.body ?? error,
    );
    return false;
  }
}

export async function syncToElastic(index, action, data, options = {}) {
  const { relatedItems } = options;

  const results = [];

  // Sync entity utama
  results.push(await syncSingleDocument(index, action, data));

  // Normalisasi relatedItems jadi array, supaya string tunggal maupun
  // array of string sama-sama bisa diproses dengan logic yang sama.
  const relatedItemFields = relatedItems ? (Array.isArray(relatedItems) ? relatedItems : [relatedItems]) : [];

  // Sync setiap related items field (kirim `data` utama sebagai context,
  // supaya transform item bisa membangun field nested dari parent-nya)
  for (const field of relatedItemFields) {
    const items = data?.[field];

    if (Array.isArray(items) && items.length > 0) {
      const relatedResults = await Promise.all(items.map((item) => syncSingleDocument(field, action, item, data)));
      results.push(...relatedResults);
    } else if (items !== undefined && !Array.isArray(items)) {
      console.warn(`[ES Sync] options.relatedItems="${field}" ditemukan tapi bukan array, dilewati.`);
    }
  }

  const allSuccess = results.every(Boolean);

  if (!allSuccess) {
    console.error(
      `[ES Sync] Sync gagal sebagian/seluruhnya untuk index="${index}" action="${action}"` +
        (relatedItemFields.length ? ` (relatedItems=${JSON.stringify(relatedItemFields)})` : "") +
        `. Total: ${results.length}, Gagal: ${results.filter((r) => !r).length}.`,
    );
  }

  return allSuccess;
}
