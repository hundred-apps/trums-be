import Elastic from "../config/ElasticSearch";
import CataloguesModel from "../models/CataloguesModel";
import PriceTagItemModel from "../models/PriceTagItemModel";
import ps from "../models/PrismaModel";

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
    transform: (data) => ({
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
      inquiry: data.inquiry
        ? {
            unique_id: data.inquiry.unique_id,
            unique_code: data.inquiry.unique_code,
            date: data.inquiry.date,
            description: data.inquiry.description ?? null,
            status: data.inquiry.status,
            priority: data.inquiry.priority,
            type: data.inquiry.type,
            request_to_id: data.inquiry.request_to_id ?? null,
            address_id: data.inquiry.address_id ?? null,
            created_at: data.inquiry.created_at,
            created_by: data.inquiry.created_by,
            updated_at: data.inquiry.updated_at,
            version: data.inquiry.version,
            request_to: data.inquiry.request_to
              ? {
                  unique_id: data.inquiry.request_to.unique_id,
                  unique_code: data.inquiry.request_to.unique_code,
                  name: data.inquiry.request_to.name ?? null,
                  email: data.inquiry.request_to.email ?? null,
                  phone: data.inquiry.request_to.phone ?? null,
                  website: data.inquiry.request_to.website ?? null,
                }
              : null,
            request_by: data.inquiry.request_by ?? null,
          }
        : null,
      people: data.people
        ? {
            name: data.people.name ?? null,
            phone: data.people.phone ?? null,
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
    transform: (data) => ({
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

      canvassing: data.canvassing
        ? {
            unique_id: data.canvassing.unique_id,
            unique_code: data.canvassing.unique_code,
            source_document: data.canvassing.source_document,
            status: data.canvassing.status,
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
      // Digabung: baik "add" maupun "update" cukup pakai update + doc_as_upsert.
      // Document ID selalu tersedia (id / unique_id) jadi ES bisa auto-create
      // kalau belum ada, atau merge kalau sudah ada — tanpa perlu bedakan
      // logic add vs update di level Elasticsearch.
      const document = entity.transform(data, context);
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
