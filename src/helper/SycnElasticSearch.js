import Elastic, { resolveElasticIndex } from "../config/ElasticSearch";
import TableConfig from "../config/TableConfig";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import { GetInquirySource } from "./HelperCanvassing";
import { HelperAttachImages } from "./HelperFiles";

const mapFilesForElastic = (files) =>
  Array.isArray(files)
    ? files.map((file) => ({
        unique_id: file.unique_id ?? null,
        reference: file.reference ?? null,
        reference_id: file.reference_id ?? null,
        filename: file.filename ?? null,
        filename_original: file.filename_original ?? null,
        mime_type: file.mime_type ?? null,
        image_path: file.image_path ?? null,
        type: file.type ?? null,
        is_deleted: file.is_deleted ?? false,
        created_at: file.created_at ?? null,
      }))
    : [];

const mapContactBrief = (contact) =>
  contact
    ? {
        unique_id: contact.unique_id ?? null,
        unique_code: contact.unique_code ?? null,
        name: contact.name ?? null,
        email: contact.email ?? null,
        phone: contact.phone ?? null,
        website: contact.website ?? null,
      }
    : null;

const mapInquirySource = (source) =>
  source
    ? {
        unique_id: source.unique_id ?? null,
        unique_code: source.unique_code ?? null,
        date: source.date ?? null,
        type: source.type ?? null,
        priority: source.priority ?? null,
        status: source.status ?? null,
        request_to: mapContactBrief(source.request_to),
        request_by: mapContactBrief(source.request_by),
        address: source.address
          ? {
              unique_id: source.address.unique_id ?? null,
              address_name: source.address.address_name ?? null,
              street: source.address.street ?? null,
              village: source.address.village ?? null,
              city: source.address.city ?? null,
              regency: source.address.regency ?? null,
              province: source.address.province ?? null,
              country: source.address.country ?? null,
            }
          : null,
      }
    : null;

const mapCatalogueForElastic = (catalogue) =>
  catalogue
    ? {
        unique_id: catalogue.unique_id ?? null,
        unique_code: catalogue.unique_code ?? null,
        name: catalogue.name ?? null,
        type: catalogue.type ?? null,
        brand: catalogue.brand ? { name: catalogue.brand.name ?? null } : null,
        images: mapFilesForElastic(catalogue.images ?? catalogue.files),
      }
    : null;

const mapVendorForElastic = (vendor) =>
  vendor
    ? {
        unique_id: vendor.unique_id ?? null,
        unique_code: vendor.unique_code ?? null,
        name: vendor.name ?? null,
        email: vendor.email ?? null,
        phone: vendor.phone ?? null,
        website: vendor.website ?? null,
        is_company: vendor.is_company ?? null,
      }
    : null;

const ENTITY_REGISTRY = {
  catalogues: {
    idField: "id",
    transform: (data) => ({
      id: data.id,
      score: data.score,
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      name: data.name,
      brand_id: data.brand_id,
      year: data.year,
      sn: data.sn,
      description: data.description,
      berat: data.berat,
      length: data.length,
      width: data.width,
      height: data.height,
      volume: data.volume,
      is_asset: data.is_asset,
      type: data.type,
      version: data.version,
      created_at: data.created_at,
      updated_at: data.updated_at,
      created_by: data.created_by,

      brand: data.brand
        ? {
            name: data.brand.name,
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

  address: {
    idField: "id",
    transform: (data) => ({
      id: data.id,
      score: data.score,
      unique_id: data.unique_id,
      contact_id: data.contact_id,
      contact_name: data.contact_name,
      address_name: data.address_name,
      phone: data.phone,
      street: data.street,
      village_id: data.village_id,
      village: data.village,
      city: data.city,
      regency: data.regency,
      province: data.province,
      country: data.country,
      codepos: data.codepos,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,

      people: data.people
        ? {
            name: data.people.name ?? null,
            phone: data.people.phone ?? null,
          }
        : null,

      villages: data.villages
        ? {
            id: data.villages.id,
            district_id: data.villages.district_id,
            name: data.villages.name,

            districts: data.villages.districts
              ? {
                  id: data.villages.districts.id,
                  regency_id: data.villages.districts.regency_id,
                  name: data.villages.districts.name,
                  kode_jne: data.villages.districts.kode_jne,

                  regencies: data.villages.districts.regencies
                    ? {
                        id: data.villages.districts.regencies.id,
                        province_id: data.villages.districts.regencies.province_id,
                        name: data.villages.districts.regencies.name,

                        province: data.villages.districts.regencies.province
                          ? {
                              id: data.villages.districts.regencies.province.id,
                              name: data.villages.districts.regencies.province.name,
                            }
                          : null,
                      }
                    : null,
                }
              : null,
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
      status_cek: data.status_cek,
      checked_at: data.checked_at,
      checked_by: data.checked_by,
      expired_price: data.expired_price ?? null,
      address: data.address,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      source: mapInquirySource(data.source),
      images: mapFilesForElastic(data.images ?? data.files),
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
    transform: (data, context) => {
      const canvassingData = context ?? data.canvassing ?? null;

      return {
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
        images: mapFilesForElastic(data.images ?? data.files),

        canvassing: canvassingData
          ? {
              unique_id: canvassingData.unique_id ?? null,
              unique_code: canvassingData.unique_code ?? null,
              source_document: canvassingData.source_document ?? null,
              status: canvassingData.status ?? null,
              expired_price: canvassingData.expired_price ?? null,
              source: mapInquirySource(canvassingData.source),
            }
          : null,

        canvassing_vendor:
          data.canvassing_vendor?.map((vendor) => ({
            canvassing_item_id: vendor.canvassing_item_id,
            canvassing_item_version: vendor.canvassing_item_version,
            catalogue_id: vendor.catalogue_id ?? null,
            catalogue_version: vendor.catalogue_version ?? null,
            quantity: vendor.quantity,
            unit_id: vendor.unit_id,
            unit_name: vendor.unit_name,
            unit_price: vendor.unit_price,
            unit_version: vendor.unit_version,
            total_price: vendor.total_price,
            total_selling_price: vendor.total_selling_price,
            selling_price: vendor.selling_price,
            status: vendor.status,
            catalogue: mapCatalogueForElastic(vendor.catalogue),
            images: mapFilesForElastic(vendor.images ?? vendor.files),
            vendor: vendor.vendor
              ? {
                  unique_id: vendor.vendor.unique_id ?? null,
                  unique_code: vendor.vendor.unique_code ?? null,
                  name: vendor.vendor.name ?? null,
                  email: vendor.vendor.email ?? null,
                  phone: vendor.vendor.phone ?? null,
                  website: vendor.vendor.website ?? null,
                  is_company: vendor.vendor.is_company ?? null,
                  tags: vendor.vendor.tags ?? null,
                }
              : null,
          })) ?? [],
      };
    },
  },

  canvassing_vendor: {
    idField: "id",
    transform: (data, context) => {
      const itemData = context ?? data.canvassing_item ?? null;
      const canvassingData = itemData?.canvassing ?? null;

      return {
        id: data.id,
        unique_id: data.unique_id,
        canvassing_item_id: data.canvassing_item_id ?? null,
        canvassing_item_version: data.canvassing_item_version ?? null,
        pricetag_item_id: data.pricetag_item_id ?? null,
        pricetag_item_version: data.pricetag_item_version ?? null,
        vendor_id: data.vendor_id ?? null,
        vendor_version: data.vendor_version ?? null,
        catalogue_id: data.catalogue_id ?? null,
        catalogue_version: data.catalogue_version ?? null,
        equivalent_id: data.equivalent_id ?? null,
        type_item: data.type_item ?? null,
        quantity: data.quantity ?? null,
        unit_id: data.unit_id ?? null,
        unit_name: data.unit_name ?? null,
        unit_version: data.unit_version ?? null,
        unit_price: data.unit_price ?? null,
        total_price: data.total_price ?? null,
        selling_price: data.selling_price ?? null,
        total_selling_price: data.total_selling_price ?? null,
        is_warranty: data.is_warranty ?? null,
        warranty: data.warranty ?? null,
        warranty_unit: data.warranty_unit ?? null,
        discount: data.discount ?? null,
        discount_unit: data.discount_unit ?? null,
        delivery_time: data.delivery_time ?? null,
        delivery_unit_time: data.delivery_unit_time ?? null,
        delivery_cost: data.delivery_cost ?? null,
        expected_delivery: data.expected_delivery ?? null,
        sourcing_document: data.sourcing_document ?? null,
        addtional_information: data.addtional_information ?? null,
        profit: data.profit ?? null,
        profit_unit: data.profit_unit ?? null,
        profit_nominal: data.profit_nominal ?? null,
        profit_percent: data.profit_percent ?? null,
        fee: data.fee ?? null,
        fee_unit: data.fee_unit ?? null,
        fee_nominal: data.fee_nominal ?? null,
        fee_percent: data.fee_percent ?? null,
        ongkir: data.ongkir ?? null,
        ongkir_unit: data.ongkir_unit ?? null,
        status: data.status ?? null,
        reference: data.reference ?? null,
        reference_id: data.reference_id ?? null,
        created_at: data.created_at ?? null,
        created_by: data.created_by ?? null,
        updated_at: data.updated_at ?? null,
        version: data.version ?? null,
        is_deleted: data.is_deleted ?? false,
        images: mapFilesForElastic(data.images ?? data.files),
        vendor: mapVendorForElastic(data.vendor),
        catalogue: mapCatalogueForElastic(data.catalogue),
        canvassing_item: itemData
          ? {
              unique_id: itemData.unique_id ?? null,
              catalogue_id: itemData.catalogue_id ?? null,
              catalogue_name: itemData.catalogue_name ?? null,
              catalogue_version: itemData.catalogue_version ?? null,
              unit_id: itemData.unit_id ?? null,
              unit_name: itemData.unit_name ?? null,
              unit_version: itemData.unit_version ?? null,
              quantity: itemData.quantity ?? null,
              type_item: itemData.type_item ?? null,
              unit_selling_price: itemData.unit_selling_price ?? null,
              total_selling_price: itemData.total_selling_price ?? null,
              canvassing: canvassingData
                ? {
                    unique_id: canvassingData.unique_id ?? null,
                    unique_code: canvassingData.unique_code ?? null,
                    source_document: canvassingData.source_document ?? null,
                    status: canvassingData.status ?? null,
                    expired_price: canvassingData.expired_price ?? null,
                    source: mapInquirySource(canvassingData.source),
                  }
                : null,
            }
          : null,
      };
    },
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
  purchase_order: {
    idField: "id",
    transform: (data) => ({
      id: data.id,
      score: data.score,
      unique_id: data.unique_id,
      unique_code: data.unique_code,
      type: data.type,
      vendor_id: data.vendor_id,
      vendor_name: data.vendor_name,
      pic_id: data.pic_id,
      pic_name: data.pic_name,
      total_price: data.total_price,
      expected_arrival: data.expected_arrival,
      date: data.date,
      created_at: data.created_at,
      created_by: data.created_by,
      updated_at: data.updated_at,
      version: data.version,
      address: data.address
        ? {
            unique_id: data.address.unique_id,
            contact_name: data.address.contact_name,
            address_name: data.address.address_name,
            street: data.address.street,
            village: data.address.village,
            city: data.address.city,
            regency: data.address.regency,
            province: data.address.province,
            country: data.address.country,
            codepos: data.address.codepos,
          }
        : null,
      vendor: data.vendor
        ? {
            unique_id: data.vendor.unique_id,
            unique_code: data.vendor.unique_code,
            name: data.vendor.name,
            phone: data.vendor.phone,
            is_company: data.vendor.is_company,
          }
        : null,

      pic: data.pic
        ? {
            unique_id: data.pic.unique_id,
            unique_code: data.pic.unique_code,
            name: data.pic.name,
            phone: data.pic.phone,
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

  purchase_order_item: {
    idField: "id",
    transform: (data, context) => ({
      id: data.id,
      score: data.score,
      unique_id: data.unique_id,
      catalogue_id: data.catalogue_id,
      catalogue_name: data.catalogue_name,
      unit_name: data.unit_name,
      quantity: data.quantity,
      unit_price: data.unit_price,
      po_unit_price: data.po_unit_price,
      total_price: data.total_price,
      status: data.status,
      warranty: data.warranty,
      warranty_unit: data.warranty_unit,

      purchase_order: context
        ? {
            unique_id: context.unique_id,
            unique_code: context.unique_code,
            type: context.type,
            vendor_id: context.vendor_id,
            vendor_name: context.vendor_name,
            pic_id: context.pic_id,
            pic_name: context.pic_name,
            sourcing_document: context.sourcing_document,
            status: context.status,
            date: context.date,
            expected_arrival: context.expected_arrival,
            total_price: context.total_price,

            address: context.address
              ? {
                  unique_id: context.address.unique_id,
                  contact_name: context.address.contact_name,
                  address_name: context.address.address_name,
                  street: context.address.street,
                  village: context.address.village,
                  city: context.address.city,
                  regency: context.address.regency,
                  province: context.address.province,
                  country: context.address.country,
                  codepos: context.address.codepos,
                }
              : null,

            vendor: context.vendor
              ? {
                  unique_id: context.vendor.unique_id,
                  unique_code: context.vendor.unique_code,
                  name: context.vendor.name,
                  phone: context.vendor.phone,
                  is_company: context.vendor.is_company,
                }
              : null,

            pic: context.pic
              ? {
                  unique_id: context.pic.unique_id,
                  unique_code: context.pic.unique_code,
                  name: context.pic.name,
                  phone: context.pic.phone,
                }
              : null,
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
  const targetIndex = resolveElasticIndex(index);

  try {
    if (action === "add" || action === "update") {
      const document = entity.transform(data, context);

      if (index === "inquiries") {
        const dataSource = {
          unique_id: document.unique_id,
          unique_code: document.unique_code,
          request_to: document.request_to
            ? {
                unique_id: document.request_to.unique_id,
                unique_code: document.request_to.unique_code,
                name: document.request_to.name,
                email: document.request_to.email,
                phone: document.request_to.phone,
                website: document.request_to.website,
              }
            : null,
          request_by: document.request_by
            ? {
                unique_id: document.request_by.unique_id,
                unique_code: document.request_by.unique_code,
                name: document.request_by.name,
                email: document.request_by.email,
                phone: document.request_by.phone,
                website: document.request_by.website,
              }
            : null,
        };

        const canvassingForSource = await CanvassingModel.findMany({
          where: {
            source_document: document.unique_code,
          },
          select: { id: true }, // asumsi ini juga id ES-nya, sesuaikan sama idField canvassing
        });

        if (canvassingForSource.length > 0) {
          await Promise.all(
            canvassingForSource.map((canvassing) =>
              Elastic.update({
                index: resolveElasticIndex("canvassing"),
                id: String(canvassing.id), // ganti sesuai idField canvassing (id/unique_id)
                doc: {
                  source: dataSource,
                },
                // JANGAN pakai doc_as_upsert di sini
              }),
            ),
          );
        }
      }

      await Elastic.update({
        index: targetIndex,
        id: documentId,
        doc: document,
        doc_as_upsert: true,
      });
    } else if (action === "delete") {
      await Elastic.delete({
        index: targetIndex,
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
      `[ES Sync] Gagal sync index="${targetIndex}" id=${documentId} action="${action}":`,
      error?.meta?.body ?? error,
    );
    return false;
  }
}

function normalizeRelatedItems(relatedItems) {
  if (!relatedItems) return [];
  const list = Array.isArray(relatedItems) ? relatedItems : [relatedItems];
  return list
    .map((entry) => {
      if (typeof entry === "string") {
        return { field: entry, relatedItems: [] };
      }
      if (entry && typeof entry === "object" && typeof entry.field === "string") {
        return { field: entry.field, relatedItems: entry.relatedItems || [] };
      }
      return null;
    })
    .filter(Boolean);
}

async function syncRelatedTree(parentIndex, action, parentData, relatedItems, results) {
  const entries = normalizeRelatedItems(relatedItems);

  for (const { field, relatedItems: nestedRelated } of entries) {
    const items = parentData?.[field];

    if (Array.isArray(items) && items.length > 0) {
      const relatedResults = await Promise.all(
        items.map((item) => syncSingleDocument(field, action, item, parentData)),
      );
      results.push(...relatedResults);

      const hasNested = Array.isArray(nestedRelated) ? nestedRelated.length > 0 : Boolean(nestedRelated);
      if (hasNested) {
        for (const item of items) {
          const itemContext = { ...item, [parentIndex]: parentData };
          await syncRelatedTree(field, action, itemContext, nestedRelated, results);
        }
      }
    } else if (items !== undefined && !Array.isArray(items)) {
      console.warn(`[ES Sync] options.relatedItems="${field}" ditemukan tapi bukan array, dilewati.`);
    }
  }
}

export async function syncToElastic(index, action, data, options = {}) {
  const { relatedItems } = options;

  const results = [];

  // Sync entity utama
  results.push(await syncSingleDocument(index, action, data));

  // Normalisasi relatedItems (string, array of string, atau object { field, relatedItems })
  const relatedEntries = normalizeRelatedItems(relatedItems);

  await syncRelatedTree(index, action, data, relatedEntries, results);

  const allSuccess = results.every(Boolean);

  if (!allSuccess) {
    const fieldNames = relatedEntries.map((entry) => entry.field);
    console.error(
      `[ES Sync] Sync gagal sebagian/seluruhnya untuk index="${index}" action="${action}"` +
        (fieldNames.length ? ` (relatedItems=${JSON.stringify(fieldNames)})` : "") +
        `. Total: ${results.length}, Gagal: ${results.filter((r) => !r).length}.`,
    );
  }

  return allSuccess;
}

export async function syncCanvassingItemByUniqueId(uniqueId) {
  if (!uniqueId) return false;

  try {
    const item = await CanvassingItemModel.findUnique({
      where: { unique_id: uniqueId },
      include: TableConfig.canvassing_item.includes,
    });

    if (!item) {
      return false;
    }

    if (item.canvassing) {
      await GetInquirySource(item.canvassing);
    }

    await HelperAttachImages(item, "canvassing_item");
    if (Array.isArray(item.canvassing_vendor) && item.canvassing_vendor.length > 0) {
      await HelperAttachImages(item.canvassing_vendor, "canvassing_vendor");
    }

    return await syncToElastic("canvassing_item", "update", item);
  } catch (error) {
    console.error(`[ES Sync] Gagal sync canvassing_item unique_id=${uniqueId}:`, error?.meta?.body ?? error);
    return false;
  }
}

async function prefetchInquiriesByCode(sourceCodes) {
  const uniqueCodes = [...new Set(sourceCodes.filter(Boolean))];
  const map = new Map();

  if (uniqueCodes.length === 0) {
    return map;
  }

  const inquiries = await InquiriesModel.findMany({
    where: { unique_code: { in: uniqueCodes } },
    include: {
      request_to: true,
      request_by: true,
      address: true,
      item_request: true,
    },
  });

  for (const inquiry of inquiries) {
    if (inquiry.unique_code) {
      map.set(inquiry.unique_code, inquiry);
    }
  }

  return map;
}

async function bulkIndexTable({ table, model, includes, attachSources, batchSize, errors }) {
  const entity = ENTITY_REGISTRY[table];
  const targetIndex = resolveElasticIndex(table);
  let lastId = null;
  let totalSynced = 0;

  while (true) {
    const rows = await model.findMany({
      ...(lastId !== null ? { where: { id: { gt: lastId } } } : {}),
      orderBy: { id: "asc" },
      take: batchSize,
      include: includes,
    });

    if (!rows || rows.length === 0) {
      break;
    }

    lastId = rows[rows.length - 1].id;

    if (attachSources) {
      await attachSources(rows);
    }

    const operations = [];
    for (const row of rows) {
      const rawId = row?.[entity.idField];
      if (!rawId) {
        errors.push({
          index: targetIndex,
          id: null,
          status: 0,
          error: `Field '${entity.idField}' tidak ditemukan`,
        });
        continue;
      }

      const doc = entity.transform(row);
      operations.push({ update: { _index: targetIndex, _id: String(rawId) } });
      operations.push({ doc, doc_as_upsert: true });
    }

    if (operations.length > 0) {
      const response = await Elastic.bulk({ operations });
      const items = response?.items || [];

      if (response?.errors) {
        for (const item of items) {
          const opResult = item.update || item.index || item.delete;
          if (opResult?.error) {
            errors.push({
              index: opResult._index ?? targetIndex,
              id: opResult._id ?? null,
              status: opResult.status ?? 0,
              error: opResult.error,
            });
          } else {
            totalSynced += 1;
          }
        }
      } else {
        totalSynced += operations.length / 2;
      }
    }

    if (rows.length < batchSize) {
      break;
    }
  }

  return totalSynced;
}

export async function syncAllCanvassingToElastic({ batchSize = 100 } = {}) {
  const safeBatchSize = Math.max(1, Number(batchSize) || 100);
  const errors = [];
  const counts = {
    canvassing: 0,
    canvassing_item: 0,
    canvassing_vendor: 0,
  };

  counts.canvassing = await bulkIndexTable({
    table: "canvassing",
    model: CanvassingModel,
    includes: TableConfig.canvassing.includes,
    batchSize: safeBatchSize,
    errors,
    attachSources: async (rows) => {
      const inquiryMap = await prefetchInquiriesByCode(rows.map((r) => r.source_document));
      for (const row of rows) {
        row.source = row.source_document ? inquiryMap.get(row.source_document) ?? null : null;
      }
      await HelperAttachImages(rows, "canvassing");
    },
  });

  counts.canvassing_item = await bulkIndexTable({
    table: "canvassing_item",
    model: CanvassingItemModel,
    includes: TableConfig.canvassing_item.includes,
    batchSize: safeBatchSize,
    errors,
    attachSources: async (rows) => {
      const inquiryMap = await prefetchInquiriesByCode(rows.map((r) => r.canvassing?.source_document));
      for (const row of rows) {
        if (row.canvassing) {
          row.canvassing.source = row.canvassing.source_document
            ? inquiryMap.get(row.canvassing.source_document) ?? null
            : null;
        }
      }
      await HelperAttachImages(rows, "canvassing_item");
      const allVendors = rows.flatMap((r) => r.canvassing_vendor || []);
      if (allVendors.length > 0) {
        await HelperAttachImages(allVendors, "canvassing_vendor");
      }
    },
  });

  counts.canvassing_vendor = await bulkIndexTable({
    table: "canvassing_vendor",
    model: CanvassingVendorModel,
    includes: TableConfig.canvassing_vendor.includes,
    batchSize: safeBatchSize,
    errors,
    attachSources: async (rows) => {
      const inquiryMap = await prefetchInquiriesByCode(
        rows.map((r) => r.canvassing_item?.canvassing?.source_document),
      );
      for (const row of rows) {
        if (row.canvassing_item?.canvassing) {
          row.canvassing_item.canvassing.source = row.canvassing_item.canvassing.source_document
            ? inquiryMap.get(row.canvassing_item.canvassing.source_document) ?? null
            : null;
        }
      }
      await HelperAttachImages(rows, "canvassing_vendor");
    },
  });

  return {
    success: errors.length === 0,
    indices: {
      canvassing: resolveElasticIndex("canvassing"),
      canvassing_item: resolveElasticIndex("canvassing_item"),
      canvassing_vendor: resolveElasticIndex("canvassing_vendor"),
    },
    counts,
    errors,
  };
}
