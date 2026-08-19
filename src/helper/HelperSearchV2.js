export const SEARCH_QUERIES = {
  catalogues: (q) => [
    {
      match: {
        name: {
          query: q,
          boost: 8,
          operator: "and",
        },
      },
    },
    {
      match_phrase_prefix: {
        name: {
          query: q,
          boost: 5,
        },
      },
    },
    {
      multi_match: {
        query: q,
        fields: ["name^3", "brand_name^2", "sn^2", "description"],
        fuzziness: "AUTO",
        operator: "and",
        boost: 2,
      },
    },
  ],
  contacts: (q) => [
    {
      match: {
        name: {
          query: q,
          fuzziness: "AUTO",
          prefix_length: 2,
          operator: "and", // ⬅️ tambah ini
          boost: 6,
        },
      },
    },
    {
      match_phrase_prefix: {
        name: {
          query: q,
          boost: 8,
        },
      },
    },
    {
      match: {
        name: {
          query: q,
          fuzziness: "AUTO",
          operator: "and", // ⬅️ tambah ini
          boost: 6,
        },
      },
    },
    {
      multi_match: {
        query: q,
        fields: ["name^4", "phone^2", "email^2", "website", "title"],
        fuzziness: "AUTO",
        prefix_length: 2,
        operator: "and",
        boost: 3,
      },
    },
  ],
  inquiries: (q) => [
    // ==========================================
    // EXACT IDENTIFIER MATCH
    // ==========================================

    // Nomor inquiry exact
    {
      term: {
        "unique_code.keyword": {
          value: q,
          boost: 100,
        },
      },
    },

    // Nomor SO exact
    {
      term: {
        "so.unique_code.keyword": {
          value: q,
          boost: 100,
        },
      },
    },

    // Nomor RAB exact
    {
      term: {
        "rab.unique_code.keyword": {
          value: q,
          boost: 100,
        },
      },
    },

    // Nomor penawaran exact
    {
      term: {
        "penawaran.unique_code.keyword": {
          value: q,
          boost: 100,
        },
      },
    },

    // ==========================================
    // PREFIX
    // ==========================================

    {
      match_phrase_prefix: {
        unique_code: {
          query: q,
          boost: 30,
        },
      },
    },

    // ==========================================
    // TEXT SEARCH
    // ==========================================

    {
      match: {
        "request_to.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    {
      match: {
        "item_request.catalogue_name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    {
      match: {
        "request_by.name": {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    {
      match: {
        "people.name": {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    // SO
    {
      match: {
        "so.unique_code": {
          query: q,
          operator: "and",
          boost: 7,
        },
      },
    },

    // RAB
    {
      match: {
        "rab.unique_code": {
          query: q,
          operator: "and",
          boost: 7,
        },
      },
    },

    // PENAWARAN
    {
      match: {
        "penawaran.unique_code": {
          query: q,
          operator: "and",
          boost: 7,
        },
      },
    },

    // ==========================================
    // FUZZY SEARCH
    // ==========================================

    {
      multi_match: {
        query: q,
        fields: [
          "unique_code^8",
          "request_to.name^7",
          "item_request.catalogue_name^6",
          "request_by.name^5",
          "people.name^5",

          "so.unique_code^5",
          "rab.unique_code^5",
          "penawaran.unique_code^5",

          "request_to.phone^4",
          "request_by.phone^4",
          "people.phone^4",
          "address.address_name^3",
          "address.street^2",
          "description",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  address: (q) => [
    // Nama perusahaan
    {
      match: {
        contact_name: {
          query: q,
          operator: "and",
          boost: 15,
        },
      },
    },

    {
      match: {
        address_name: {
          query: q,
          operator: "and",
          boost: 15,
        },
      },
    },

    // PIC
    {
      match: {
        "people.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Alamat jalan
    {
      match: {
        street: {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    {
      match_phrase_prefix: {
        street: {
          query: q,
          boost: 8,
        },
      },
    },

    // Telepon
    {
      match: {
        "people.phone": {
          query: q,
          boost: 8,
        },
      },
    },

    // Wilayah
    {
      match: {
        village: {
          query: q,
          boost: 8,
        },
      },
    },

    {
      match: {
        city: {
          query: q,
          boost: 7,
        },
      },
    },

    {
      match: {
        regency: {
          query: q,
          boost: 6,
        },
      },
    },

    {
      match: {
        province: {
          query: q,
          boost: 5,
        },
      },
    },

    // Fuzzy search
    {
      multi_match: {
        query: q,
        fields: [
          "contact_name^8",
          "address_name^8",
          "people.name^6",
          "street^5",
          "village^4",
          "city^3",
          "regency^3",
          "province^2",
        ],
        fuzziness: "AUTO",
        operator: "and",
        boost: 2,
      },
    },
  ],
  item_request: (q) => [
    // Nama barang exact
    {
      match: {
        catalogue_name: {
          query: q,
          operator: "and",
          boost: 15,
        },
      },
    },

    // Nama barang prefix
    {
      match_phrase_prefix: {
        catalogue_name: {
          query: q,
          boost: 12,
        },
      },
    },

    // Nomor inquiry exact
    {
      term: {
        "inquiry.unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor inquiry prefix
    {
      match_phrase_prefix: {
        "inquiry.unique_code": {
          query: q,
          boost: 15,
        },
      },
    },

    // Nama customer (request_to)
    {
      match: {
        "inquiry.request_to.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // PIC (request_by)
    {
      match: {
        "inquiry.request_by.name": {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    // Fuzzy
    {
      multi_match: {
        query: q,
        fields: [
          "catalogue_name^8",
          "inquiry.unique_code^7",
          "inquiry.request_to.name^6",
          "inquiry.request_by.name^5",
          // "description",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],

  canvassing: (q) => [
    // Nomor canvassing exact
    {
      term: {
        "unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor canvassing prefix
    {
      match_phrase_prefix: {
        unique_code: {
          query: q,
          boost: 15,
        },
      },
    },

    // Source document exact
    {
      term: {
        "source_document.keyword": {
          value: q,
          boost: 18,
        },
      },
    },

    // Source document prefix
    {
      match_phrase_prefix: {
        source_document: {
          query: q,
          boost: 12,
        },
      },
    },

    // Nama customer - exact/whole-word match
    {
      match: {
        "source.request_to.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Nama customer - prefix match (biar "bio" nemu "Bionesia")
    {
      match_phrase_prefix: {
        "source.request_to.name": {
          query: q,
          boost: 9,
        },
      },
    },

    // PIC / Request By - exact/whole-word match
    {
      match: {
        "source.request_by.name": {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    // PIC / Request By - prefix match
    {
      match_phrase_prefix: {
        "source.request_by.name": {
          query: q,
          boost: 7,
        },
      },
    },

    // Nomor telepon customer
    {
      match: {
        "source.request_to.phone": {
          query: q,
          operator: "and",
          boost: 7,
        },
      },
    },

    // Status
    {
      term: {
        "status.keyword": {
          value: q,
          boost: 6,
        },
      },
    },

    // Description
    {
      match: {
        description: {
          query: q,
          operator: "and",
          boost: 3,
        },
      },
    },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "unique_code^10",
          "source_document^9",
          "source.request_to.name^7",
          "source.request_by.name^6",
          "source.request_to.phone^5",
          "status^3",
          "description^2",
        ],
        fuzziness: "AUTO",
        operator: "and",
        boost: 2,
      },
    },
  ],

  pricetag_item: (q) => [
    // Nama barang exact
    {
      match: {
        "catalogue.name": {
          query: q,
          operator: "and",
          boost: 20,
        },
      },
    },

    // Nama barang prefix
    {
      match_phrase_prefix: {
        "catalogue.name": {
          query: q,
          boost: 15,
        },
      },
    },

    // Supplier / Owner
    {
      match: {
        "pricetag.owner.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Customer / To
    {
      match: {
        "pricetag.to.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // PIC quotation
    {
      match: {
        "pricetag.pic_name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Brand
    {
      match: {
        "catalogue.brand.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Unit
    {
      match: {
        unit_name: {
          query: q,
          boost: 3,
        },
      },
    },

    {
      multi_match: {
        query: q,
        fields: [
          "catalogue.name^10",
          "pricetag.owner.name^7",
          "pricetag.to.name^7",
          "pricetag.pic_name^6",
          "catalogue.brand.name^5",
          "unit_name^2",
          "note",
        ],
        fuzziness: "AUTO",
        prefix_length: 2, // ⬅️ huruf awal harus persis, kurangi fuzzy liar
        operator: "and", // ⬅️ wajib semua token match (di salah satu field gabungan)
        boost: 2,
      },
    },
  ],
  purchase_order: (q) => [
    // Nomor PO exact
    {
      term: {
        "unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor PO prefix
    {
      match_phrase_prefix: {
        unique_code: {
          query: q,
          boost: 15,
        },
      },
    },

    // Nama vendor
    {
      match: {
        vendor_name: {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Nama PIC
    {
      match: {
        pic_name: {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Nama vendor dari object
    {
      match: {
        "vendor.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Nama PIC dari object
    {
      match: {
        "pic.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Nama alamat
    {
      match: {
        "address.address_name": {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    // Jalan
    // {
    //   match: {
    //     "address.street": {
    //       query: q,
    //       operator: "and",
    //       boost: 6,
    //     },
    //   },
    // },

    // Kota
    // {
    //   match: {
    //     "address.city": {
    //       query: q,
    //       operator: "and",
    //       boost: 5,
    //     },
    //   },
    // },

    // Kabupaten
    // {
    //   match: {
    //     "address.regency": {
    //       query: q,
    //       operator: "and",
    //       boost: 5,
    //     },
    //   },
    // },

    // Provinsi
    // {
    //   match: {
    //     "address.province": {
    //       query: q,
    //       operator: "and",
    //       boost: 5,
    //     },
    //   },
    // },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "unique_code^10",
          "vendor_name^9",
          "vendor.name^9",
          "pic_name^8",
          "pic.name^8",
          "vendor.phone^6",
          "pic.phone^6",
          "address.address_name^5",
          // "address.street^4",
          // "address.village^3",
          // "address.city^3",
          // "address.regency^3",
          // "address.province^3",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  purchase_order_item: (q) => [
    // Nama barang exact
    {
      match: {
        catalogue_name: {
          query: q,
          operator: "and",
          boost: 20,
        },
      },
    },

    // Nama barang prefix
    {
      match_phrase_prefix: {
        catalogue_name: {
          query: q,
          boost: 15,
        },
      },
    },

    // Nomor PO exact
    {
      term: {
        "purchase_order.unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor PO prefix
    {
      match_phrase_prefix: {
        "purchase_order.unique_code": {
          query: q,
          boost: 15,
        },
      },
    },

    // SAP / Sourcing Document
    {
      term: {
        "purchase_order.sourcing_document.keyword": {
          value: q,
          boost: 18,
        },
      },
    },

    // Vendor
    {
      match: {
        "purchase_order.vendor_name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Vendor Object
    {
      match: {
        "purchase_order.vendor.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // PIC
    {
      match: {
        "purchase_order.pic_name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // PIC Object
    {
      match: {
        "purchase_order.pic.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Status Item
    {
      term: {
        "status.keyword": {
          value: q,
          boost: 8,
        },
      },
    },

    // Status PO
    {
      term: {
        "purchase_order.status.keyword": {
          value: q,
          boost: 8,
        },
      },
    },

    // Unit
    {
      match: {
        unit_name: {
          query: q,
          boost: 3,
        },
      },
    },

    // Kota
    {
      match: {
        "purchase_order.address.city": {
          query: q,
          boost: 4,
        },
      },
    },

    // Kabupaten
    {
      match: {
        "purchase_order.address.regency": {
          query: q,
          boost: 4,
        },
      },
    },

    // Provinsi
    {
      match: {
        "purchase_order.address.province": {
          query: q,
          boost: 4,
        },
      },
    },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "catalogue_name^10",
          "purchase_order.unique_code^9",
          "purchase_order.sourcing_document^9",
          "purchase_order.vendor_name^8",
          "purchase_order.vendor.name^8",
          "purchase_order.pic_name^7",
          "purchase_order.pic.name^7",
          "purchase_order.vendor.phone^6",
          "purchase_order.pic.phone^6",
          "purchase_order.address.address_name^5",
          "purchase_order.address.street^4",
          "purchase_order.address.city^3",
          "purchase_order.address.regency^3",
          "purchase_order.address.province^3",
          "unit_name^2",
          "status^2",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  pricetag: (q) => [
    // 🔥 Exact quotation number
    {
      term: {
        "unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // 🔥 Prefix quotation number
    {
      match_phrase_prefix: {
        unique_code: {
          query: q,
          boost: 15,
        },
      },
    },

    // 🔥 Customer
    {
      match: {
        "to.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // 🔥 Owner
    {
      match: {
        "owner.name": {
          query: q,
          operator: "and",
          boost: 11,
        },
      },
    },

    // 🔥 Item catalogue
    {
      match: {
        "pricetag_item.catalogue.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // 🔥 PIC
    {
      match: {
        pic_name: {
          query: q,
          operator: "and",
          boost: 8,
        },
      },
    },

    // 🔥 Creator
    {
      match: {
        "people.name": {
          query: q,
          operator: "and",
          boost: 7,
        },
      },
    },

    // 🔥 Category
    {
      match: {
        category: {
          query: q,
          boost: 6,
        },
      },
    },

    // 🔥 Subject
    {
      match: {
        subject: {
          query: q,
          operator: "and",
          boost: 5,
        },
      },
    },

    // 🔥 Note
    {
      match: {
        note: {
          query: q,
          operator: "and",
          boost: 4,
        },
      },
    },

    // 🔥 Flexible search
    {
      multi_match: {
        query: q,
        fields: [
          "unique_code^8",
          "to.name^7",
          "owner.name^7",
          "pricetag_item.catalogue.name^6",
          "pic_name^5",
          "people.name^5",
          "category^4",
          "subject^3",
          "note^2",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  pricetag_item: (q) => [
    // Nama barang exact
    {
      match: {
        "catalogue.name": {
          query: q,
          operator: "and",
          boost: 20,
        },
      },
    },

    // Nama barang prefix
    {
      match_phrase_prefix: {
        "catalogue.name": {
          query: q,
          boost: 15,
        },
      },
    },

    // // Kode barang exact
    // {
    //   term: {
    //     "catalogue.unique_code.keyword": {
    //       value: q,
    //       boost: 18,
    //     },
    //   },
    // },

    // // Nomor quotation exact
    // {
    //   term: {
    //     "pricetag.unique_code.keyword": {
    //       value: q,
    //       boost: 20,
    //     },
    //   },
    // },

    // // Nomor quotation prefix
    // {
    //   match_phrase_prefix: {
    //     "pricetag.unique_code": {
    //       query: q,
    //       boost: 15,
    //     },
    //   },
    // },

    // Supplier
    {
      match: {
        "pricetag.owner.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Customer
    {
      match: {
        "pricetag.to.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // PIC
    {
      match: {
        "pricetag.pic_name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Brand
    {
      match: {
        "catalogue.brand.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Unit
    {
      match: {
        unit_name: {
          query: q,
          boost: 4,
        },
      },
    },

    // Note quotation
    {
      match: {
        "pricetag.note": {
          query: q,
          boost: 4,
        },
      },
    },

    // Reference
    {
      term: {
        "reference.keyword": {
          value: q,
          boost: 3,
        },
      },
    },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "catalogue.name^10",
          "catalogue.brand.name^8",
          "pricetag.owner.name^7",
          "pricetag.to.name^7",
          "pricetag.pic_name^6",
          "pricetag.note^4",
          "unit_name^2",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  canvassing_item: (q) => [
    // Nama barang exact
    {
      match: {
        catalogue_name: {
          query: q,
          operator: "and",
          boost: 20,
        },
      },
    },

    // Nama barang prefix
    {
      match_phrase_prefix: {
        catalogue_name: {
          query: q,
          boost: 15,
        },
      },
    },

    // Nomor canvassing exact
    {
      term: {
        "canvassing.unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor canvassing prefix
    {
      match_phrase_prefix: {
        "canvassing.unique_code": {
          query: q,
          boost: 15,
        },
      },
    },

    // Nomor inquiry exact
    {
      term: {
        "canvassing.source_document.keyword": {
          value: q,
          boost: 18,
        },
      },
    },

    // Nomor inquiry prefix
    {
      match_phrase_prefix: {
        "canvassing.source_document": {
          query: q,
          boost: 12,
        },
      },
    },

    // Customer
    {
      match: {
        "canvassing.source.request_to.unique_id": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },
    {
      match: {
        "canvassing.source.request_to.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // PIC Customer
    {
      match: {
        "canvassing.source.request_by.unique_id": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    {
      match: {
        "canvassing.source.request_by.name": {
          query: q,
          operator: "and",
          boost: 10,
        },
      },
    },

    // Vendor
    {
      match: {
        "canvassing_vendor.vendor.name": {
          query: q,
          operator: "and",
          boost: 12,
        },
      },
    },

    // Status Canvassing
    {
      term: {
        "canvassing.status.keyword": {
          value: q,
          boost: 8,
        },
      },
    },

    // Unit
    {
      match: {
        unit_name: {
          query: q,
          boost: 3,
        },
      },
    },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "catalogue_name^10",
          "canvassing.unique_code^9",
          "canvassing.source_document^8",
          "canvassing.source.request_to.unique_id^7",
          "canvassing.source.request_to.name^6",
          "canvassing.source.request_by.unique_id^7",
          "canvassing.source.request_by.name^6",
          "canvassing_vendor.vendor.name^6",
          "canvassing.status^4",
          "unit_name^2",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
  canvassing_vendor: (q) => [
    // Nama barang vendor
    {
      match: {
        "catalogue.name": {
          query: q,
          operator: "and",
          boost: 20,
        },
      },
    },

    // Nama barang vendor prefix
    {
      match_phrase_prefix: {
        "catalogue.name": {
          query: q,
          boost: 15,
        },
      },
    },

    // Nama barang request
    {
      match: {
        "canvassing_item.catalogue_name": {
          query: q,
          operator: "and",
          boost: 18,
        },
      },
    },

    // Nama vendor
    {
      match: {
        "vendor.name": {
          query: q,
          operator: "and",
          boost: 15,
        },
      },
    },

    // Kode barang
    {
      term: {
        "catalogue.unique_code.keyword": {
          value: q,
          boost: 15,
        },
      },
    },

    // Nomor canvassing exact
    {
      term: {
        "canvassing_item.canvassing.unique_code.keyword": {
          value: q,
          boost: 20,
        },
      },
    },

    // Nomor canvassing prefix
    {
      match_phrase_prefix: {
        "canvassing_item.canvassing.unique_code": {
          query: q,
          boost: 15,
        },
      },
    },

    // Nomor inquiry sumber
    {
      term: {
        "canvassing_item.canvassing.source_document.keyword": {
          value: q,
          boost: 18,
        },
      },
    },

    // Status canvassing
    {
      term: {
        "canvassing_item.canvassing.status.keyword": {
          value: q,
          boost: 8,
        },
      },
    },

    // Telepon vendor
    {
      match: {
        "vendor.phone": {
          query: q,
          boost: 8,
        },
      },
    },

    // Fuzzy Search
    {
      multi_match: {
        query: q,
        fields: [
          "catalogue.name^10",
          "canvassing_item.catalogue_name^9",
          "vendor.name^8",
          "catalogue.unique_code^7",
          "canvassing_item.canvassing.unique_code^7",
          "canvassing_item.canvassing.source_document^6",
          "vendor.phone^5",
          "canvassing_item.canvassing.status^3",
        ],
        fuzziness: "AUTO",
        boost: 2,
      },
    },
  ],
};

export const SEARCH_INDICES = [
  { index: "catalogues", size: 5, queries: SEARCH_QUERIES.catalogues },
  { index: "contacts", size: 5, queries: SEARCH_QUERIES.contacts },
  { index: "inquiries", size: 5, queries: SEARCH_QUERIES.inquiries },
  { index: "address", size: 3, queries: SEARCH_QUERIES.address },
  { index: "item_request", size: 3, queries: SEARCH_QUERIES.item_request },
  // { index: "canvasssing", size: 5, queries: SEARCH_QUERIES.canvassing },
  // tambah index baru di sini saja
];

function resolveNestedIn(obj, pathParts = []) {
  const results = [];

  // titik akhir: object punya `.in` array
  if (Array.isArray(obj?.in)) {
    results.push({
      path: pathParts.join("."),
      values: obj.in,
      mode: obj.mode || "exact", // default exact kalau gak dispesifikasikan
    });
    return results;
  }

  // titik akhir: obj itu sendiri array
  if (Array.isArray(obj)) {
    results.push({
      path: pathParts.join("."),
      values: obj,
      mode: "exact",
    });
    return results;
  }

  // masih object, turun lebih dalam
  if (obj && typeof obj === "object") {
    for (const [key, val] of Object.entries(obj)) {
      results.push(...resolveNestedIn(val, [...pathParts, key]));
    }
  }

  return results;
}

function resolveDeepIn(value, path = []) {
  const results = [];

  if (Array.isArray(value)) {
    if (value.length) results.push({ path: path.join("."), values: value });
    return results;
  }

  if (value && typeof value === "object") {
    if (Array.isArray(value.in)) {
      if (value.in.length) results.push({ path: path.join("."), values: value.in, mode: value.mode });
      return results;
    }

    for (const [key, subValue] of Object.entries(value)) {
      results.push(...resolveDeepIn(subValue, [...path, key]));
    }
  }

  return results;
}

export const buildSearchV2Query = ({ table, q, column }) => {
  const base = { bool: {} };

  if (!SEARCH_QUERIES[table]) {
    return {
      success: false,
      message: "table not found",
    };
  }

  if (!q?.trim() && column?.length === 0) {
    return {
      success: true,
      message: { match_all: {} },
    };
  }

  // --- free text search (q) ---
  if (q) {
    const queries = SEARCH_QUERIES[table](q);
    const isNumeric = /^\d+$/.test(q);

    if (isNumeric && table === "address") {
      queries.push({
        term: {
          codepos: {
            value: Number(q),
            boost: 3,
          },
        },
      });
    }

    // cuma set should + minimum_should_match kalau memang ada query-nya,
    // supaya gak jadi "impossible match" waktu queries kosong
    if (queries.length) {
      base.bool.should = queries;
      base.bool.minimum_should_match = 1;
    }
  }

  // --- structured column filters ---
  if (column?.length > 0) {
    const filters = [];

    for (const colObj of column) {
      for (const [field, value] of Object.entries(colObj)) {
        if (Array.isArray(value)) {
          if (value.length) {
            filters.push({ terms: { [field]: value } });
          }
          continue;
        }

        if (value && typeof value === "object") {
          const mappedField = table === "canvassing" && field === "inquiries" ? "source" : field;

          // operator style: { in: [...] }
          if (Array.isArray(value.in)) {
            if (value.in.length) {
              filters.push({ terms: { [mappedField]: value.in } });
            }
            continue;
          }

          // wrapper style "is" -> { is: { subField: { in: [...], mode? } } }
          if (value.is && typeof value.is === "object") {
            const resolved = resolveNestedIn(value.is);

            for (const { path, values, mode } of resolved) {
              if (!values.length) continue;

              const targetField = `${mappedField}.${path}`;

              if (mode === "contains") {
                // text field, cari yang mengandung kata (OR antar value)
                filters.push({
                  bool: {
                    should: values.map((v) => ({ match: { [targetField]: v } })),
                    minimum_should_match: 1,
                  },
                });
              } else {
                // exact match, pakai .keyword
                filters.push({ terms: { [`${targetField}.keyword`]: values } });
              }
            }
            continue;
          }

          // nested relation style (support arbitrary depth): { a: { b: { c: { in: [...] } } } }
          const resolvedDeep = resolveDeepIn(value);
          for (const { path, values, mode } of resolvedDeep) {
            if (!values.length) continue;

            const targetField = `${mappedField}.${path}`;

            if (mode === "contains") {
              filters.push({
                bool: {
                  should: values.map((v) => ({ match: { [targetField]: v } })),
                  minimum_should_match: 1,
                },
              });
            } else {
              filters.push({ terms: { [`${targetField}.keyword`]: values } });
            }
          }
        }
      }
    }

    if (filters.length) {
      base.bool.filter = filters;
    }
  }

  return {
    success: true,
    message: base,
  };
};
