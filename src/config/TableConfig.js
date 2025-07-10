import AddressModel from "../models/AddressModel";
import BrandsModel from "../models/BrandsModel";
import CataloguesModel from "../models/CataloguesModel";
import ChecklistModel from "../models/TemplateChecklistModel";
import ChecklistOptionValueModel from "../models/TemplateChecklistItemModel";
import ContactModel from "../models/ContactModel";
import DepartementsModel from "../models/DepartementsModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementModel from "../models/inventory_management/InventoriesMovementModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import ItemRequestModel from "../models/ItemRequestModel";
import MaintenanceChecklistModel from "../models/MaintenanceChecklistModel";
import MaintenanceOptionsModel from "../models/MaintenanceOptionsModel";
import InspectionModel from "../models/maintenances/InspectionModel";
import OffersModel from "../models/OffersModel";
import PeopleModel from "../models/PeopleModel";
import PositionModel from "../models/PositionModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import PricelistContactModel from "../models/sales/PricelistContactModel";
import PricelistModel from "../models/sales/PricelistModel";
import PurchaseRequestModel from "../models/scm/PurchaseRequestModel";
import TransactionRecapsItemsModels from "../models/TransactionRecapsItemModel";
import TransactionRecaps from "../models/TransactionRecapsModel";
import UnitsModel from "../models/UnitsModel";
import PriceTagModel from "../models/PricetagModel";
import PriceTagItemModel from "../models/PriceTagItemModel";
import StokOpnameModel from "../models/inventory_management/StokOpnameModel";
import StokOpnameItemModel from "../models/inventory_management/StokOpanameItemModel";
import MaintenancesModel from "../models/maintenances/Maintenances";
import MaintenanceItemModel from "../models/maintenances/MaintenanceItemModel";
import MaintenanceJobsModel from "../models/maintenances/MaintenanceJobsModel";
import MaintenanceTeamModel from "../models/maintenances/MaintenanceTeamModel";
import InspectionItemModel from "../models/maintenances/InspectionItemModel";

const TableConfig = {
  catalogues: {
    oneToMany: [
      "inventories_catalogue",
      "inventories_location",
      "item_request",
      "tax_item",
      "offer_item_vendor",
      "bill_item",
      "invoice_item",
      "order_item",
      "inquiries",
    ],
    oneToOne: ["people", "brand"],
    searchFields: ["unique_id", "unique_code", "brand_id", "name", "description", "unique_code", "brand.name"],
    model: CataloguesModel,
    includes: {
      brand: { select: { name: true } },
      bill_item: true,
      order_item: true,
      purchase_order_item: true,
      tax_item: true,
      inventories_catalogue: {
        include: {
          location: true,
        },
      },
      inventories_location: {
        include: {
          catalogue: true,
        },
      },
      invoice_item: true,
      item_request: true,
      offer_item_vendor: true,
      pricetag: true,
      pricetag_item: true,
      files: true,
    },
  },
  contacts: {
    oneToMany: ["address", "purchase_order", "purchase_order_item"],
    oneToOne: ["people", "brand"],
    searchFields: ["unique_id", "unique_code", "name", "email", "phone", "website", "title", "tags"],
    model: ContactModel,
    includes: {
      people_internal: {
        include: {
          position: true,
        },
      },
      address: true,
      purchase_order: true,
    },
  },
  units: {
    oneToMany: ["inventories", "item_request"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "name", "inventories.some.unit_name", "item_request.some.catalogue_name"],
    model: UnitsModel,
    includes: {
      item_request: true,
      inventories: true,
    },
  },
  item_request: {
    oneToMany: ["canvassing_item"],
    oneToOne: ["people", "catalogue", "inventory", "unit", "inquiry", "purchase_request"],
    searchFields: ["unique_id", "catalogue_name", "unit_name", "description", "catalogue.name", "unit.name"],
    model: ItemRequestModel,
    includes: {
      canvassing_item: true,
      catalogue: true,
      unit: true,
      inventory: {
        include: {
          catalogue: true,
        },
      },
      inquiry: true,
      purchase_request: true,
    },
  },
  address: {
    oneToMany: ["bills", "deliveries", "purchase_order"],
    oneToOne: ["people", "contact", "villages", "coordinates"],
    searchFields: [
      "unique_id",
      "contact_name",
      "address_name",
      "street",
      "village",
      "city",
      "regency",
      "province",
      "country",
    ],
    model: AddressModel,
    includes: {
      villages: {
        include: {
          districts: {
            include: {
              regencies: {
                include: {
                  province: true,
                },
              },
            },
          },
        },
      },
    },
  },
  transaction_recaps: {
    oneToMany: ["transaction_recaps_item"],
    oneToOne: ["people", "contacts"],
    searchFields: [
      "unique_id",
      "unique_code",
      "contact_name",
      "transaction_recaps_item.some.location_name",
      "transaction_recaps_item.some.inventory_name",
    ],
    model: TransactionRecaps,
    includes: {
      contacts: true,
      transaction_recaps_item: {
        include: {
          inventory: true,
          location: true,
          inventory_movement: true,
        },
      },
    },
  },
  transaction_recaps_item: {
    oneToMany: [],
    oneToOne: ["transaction_recaps", "inventory_movement", "location", "inventory"],
    searchFields: ["unique_id", "inventory_name", "location_name", "inventory.contact_name", "inventory.unit_name"],
    model: TransactionRecapsItemsModels,
    includes: {
      inventory: {
        include: {
          catalogue: true,
        },
      },
      inventory_movement: true,
      location: true,
      transaction_recaps: true,
    },
  },
  offers: {
    oneToMany: ["offer_item_vendor"],
    oneToOne: ["contact"],
    searchFields: ["unique_id", "contact.name", "contact.email", "sourcing_number", "notes", "unit_number"],
    model: OffersModel,
    includes: {
      offer_item_vendor: {
        include: {
          catalogue: true,
        },
      },
      contact: true,
      location: true,
    },
  },
  brands: {
    oneToMany: ["parent_brand", "catalogues"],
    oneToOne: ["parent_brand"],
    searchFields: ["unique_id", "parent_id", "name", "description"],
    model: BrandsModel,
    includes: {
      parent_brand: true,
      catalogues: true,
    },
  },
  template_checklist: {
    oneToMany: ["template_checklist_item"],
    oneToOne: [],
    searchFields: ["unique_id", "name"],
    model: ChecklistModel,
    includes: {
      template_checklist_item: {
        include: {
          checklist: {
            include: {
              maintenance_options: true,
            },
          },
        },
      },
      template_checklist_inventory: {
        include: {
          inventory: {
            include: {
              catalogue: true,
            },
          },
        },
      },
      people: true,
    },
  },
  template_checklist_item: {
    oneToMany: [],
    oneToOne: ["unique_id", "template_checklist", "checklist"],
    searchFields: [],
    model: ChecklistOptionValueModel,
    includes: {
      template_checklist: true,
      checklist: {
        include: {
          maintenance_options: true,
        },
      },
    },
  },
  maintenance_checklist: {
    oneToMany: ["maintenance_options", "template_checklist_item"],
    oneToOne: [],
    searchFields: ["unique_id", "name"],
    model: MaintenanceChecklistModel,
    includes: {
      maintenance_options: true,
      template_checklist_item: true,
    },
  },
  maintenance_options: {
    oneToMany: [],
    oneToOne: ["maintenance_checklist"],
    searchFields: ["unique_id", "value", "maintenance_checklist.name"],
    model: MaintenanceOptionsModel,
    includes: {
      checklist: true,
    },
  },
  pricetag: {
    oneToMany: ["pricetag_item", "pricetag_condition"],
    oneToOne: ["people", "owner"],
    searchFields: ["unique_id", "name", "location.name"],
    model: PriceTagModel,
    includes: {
      owner: true,
      location: true,
      pricetag_item: {
        include: {
          catalogue: true,
          inventory: true,
        },
      },
      pricetag_condition: {
        include: {
          operation_pricetag: true,
          variable_pricetag: true,
        },
      },
    },
  },
  pricetag_item: {
    oneToMany: [],
    oneToOne: ["pricetag", "catalogue", "inventory"],
    searchFields: ["unique_id", "tag_id", "catalogue.name", "inventory.unit_name", "pricetag.name"],
    model: PriceTagItemModel,
    includes: {
      pricetag: {
        include: {
          pricetag_condition: {
            include: {
              operation_pricetag: true,
              variable_pricetag: true,
            },
          },
        },
      },
      catalogue: true,
      inventory: true,
    },
  },

  // INVENTORIES MANAGEMENT
  inventories: {
    oneToMany: ["inventory_movement_item", "item_request"],
    oneToOne: ["catalogue", "location", "unit", "contact", "inspection_item", "maintenances", "stok_opname_item"],
    searchFields: ["unique_id", "unique_code", "unit_name", "unit.name", "catalogue.name", "location.name"],
    model: InventoriesModel,
    includes: {
      catalogue: true,
      unit: true,
      inspection_item: true,
      inventory_movement_item: true,
      location: true,
      people: true,
      item_request: true,
      contact: true,
      maintenances: true,
      pricelists_item: true,
      stok_opname_item: true,
    },
  },
  inquiries: {
    oneToMany: ["item_request"],
    oneToOne: ["people", "location"],
    searchFields: ["unique_id", "unique_code", "description", "item_request.some.catalogue_name", "location.name"],
    model: InquiriesModel,
    includes: {
      item_request: {
        include: {
          inventory: true,
          catalogue: true,
        },
      },
      location: true,
      people: true,
    },
  },
  inventory_movement: {
    oneToMany: ["inventory_movement_item"],
    oneToOne: ["people", "address", "delivery"],
    searchFields: ["unique_id", "unique_code", "from_name", "to_name", "address.address_name"],
    model: InventoriyMovementModel,
    includes: {
      address: true,
      delivery: true,
      inventory_movement_item: {
        include: {
          inventory: {
            include: {
              catalogue: true,
            },
          },
        },
      },
      files: true,
    },
  },
  inventory_movement_item: {
    oneToMany: [],
    oneToOne: ["unique_id", "people", "inventory", "inventory_movement", "contacts"],
    searchFields: [
      "quantity",
      "inventory_movement.from_name",
      "inventory_movement.to_name",
      "inventory_movement.address.some.address_name",
    ],
    model: InventoriyMovementItemModel,
    includes: {
      inventory_movement: true,
      inventory: {
        include: {
          catalogue: true,
        },
      },
    },
  },
  stok_opname: {
    oneToMany: ["stock_opname_item"],
    oneToOne: ["people", "location"],
    searchFields: ["unique_id", "unique_code", "location_name", "note"],
    model: StokOpnameModel,
    includes: {
      stock_opname_item: {
        include: {
          inventories: {
            include: {
              catalogue: true,
            },
          },
        },
      },
      location: true,
    },
  },
  stok_opname_item: {
    oneToMany: [""],
    oneToOne: ["stok_opname", "inventories"],
    searchFields: ["unique_id", "inventories.unit_name", "inventories.sn"],
    model: StokOpnameItemModel,
    includes: {
      inventories: {
        include: {
          catalogue: true,
        },
      },
      stock_opname: true,
    },
  },

  // END INVENTORIES MANAGEMENT

  // HUMAN CAPITAL
  people: {
    oneToMany: ["companies", "contacts", "maintenances"],
    oneToOne: [],
    searchFields: [
      "unique_id",
      "unique_code",
      "name",
      "email",
      "phone",
      "position.name",
      "address.some.address_name",
      "departement.name",
    ],
    model: PeopleModel,
    includes: {
      parent_people: true,
      departement: true,
      position: true,
      photo: true,
      user_permissions: {
        include: {
          permission: {
            include: {
              menu: {
                include: {
                  parent: true,
                },
              },
            },
          },
        },
      },
      contacts: true,
      address: true,
      companies: true,
    },
  },
  positions: {
    oneToMany: ["people"],
    oneToOne: ["created"],
    searchFields: ["unique_id", "unique_code", "name"],
    model: PositionModel,
    includes: {
      people: true,
      position_permissions: true,
    },
  },
  departements: {
    oneToMany: ["people"],
    oneToOne: ["unique_id", "unique_code", "created"],
    searchFields: ["name"],
    model: DepartementsModel,
    includes: {
      people: true,
    },
  },
  // END HUMAN CAPITAL

  // MAINTENANCE
  inspections: {
    oneToMany: ["inspection_item"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "inspection_name", "condition"],
    model: InspectionModel,
    includes: {
      inspection_item: {
        include: {
          inventories: {
            include: {
              catalogue: true,
              location: true,
            },
          },
          pic: true,
        },
      },
    },
  },
  inspection_item: {
    oneToMany: ["maintenances"],
    oneToOne: ["inspection", "pic", "inventories", "maintenances"],
    searchFields: ["unique_id", "inspection_id", "inventory_id", "pic_id", "condition"],
    model: InspectionItemModel,
    includes: {
      pic: true,
      inspection: true,
      inventories: true,
      maintenances: true,
    },
  },
  maintenances: {
    oneToMany: ["maintenance_jobs", "maintenance_item"],
    oneToOne: ["people", "inspection_item", "inventory", "location"],
    searchFields: ["unique_id", "unique_code", "inspection_item_id", "team_id", "location_id", "inventory_id"],
    model: MaintenancesModel,
    includes: {
      responsible: true,
      inventory: {
        include: {
          catalogue: true,
        },
      },
      location: true,
      team: true,
      inspection_item: true,
      maintenance_item: {
        include: {
          inventory: true,
        },
      },
      maintenance_jobs: {
        include: {
          people_pic: true,
          team: true,
        },
      },
      maintenance_jobs: true,
    },
  },
  maintenance_item: {
    oneToMany: [],
    oneToOne: ["people", "inventory", "catalogue", "unit"],
    searchFields: [
      "unique_id",
      "unique_code",
      "inventory_id",
      "inventory_name",
      "catalogue_id",
      "catalogue_name",
      "unit_id",
      "unit_name",
    ],
    model: MaintenanceItemModel,
    includes: {
      inventory: true,
      catalogue: true,
      unit: true,
    },
  },
  maintenance_team: {
    oneToMany: ["maintenance_team_member", "maintenance_jobs"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "name", "note"],
    model: MaintenanceTeamModel,
    includes: {
      maintenance_team_member: true,
      maintenance_jobs: true,
    },
  },
  maintenance_jobs: {
    oneToMany: ["maintenance_team_member", "maintenance_jobs"],
    oneToOne: ["created", "people_pic", "maintenance", "team"],
    searchFields: ["unique_id", "unique_code", "name", "maintenance_id", "maintenance_version", "pic_id", "team_id"],
    model: MaintenanceJobsModel,
    includes: {
      people_pic: true,
      maintenance: true,
      team: true,
    },
  },
  // END MAINTENANCE

  // SCM
  purchase_order: {
    oneToMany: ["purchase_order_item"],
    oneToOne: ["people", "vendor", "address"],
    searchFields: ["unique_id", "unique_code", "vendor_name"],
    model: PurchaseOrder,
    includes: {
      address: true,
      purchase_order_item: true,
      vendor: true,
    },
  },
  purchase_request: {
    oneToMany: ["item_request"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "description", "item_request.some.catalogue_name"],
    model: PurchaseRequestModel,
    includes: {
      item_request: true,
    },
  },
  // END SCM

  // SALES
  pricelist: {
    oneToMany: ["invoice_item", "pricelist_item"],
    oneToOne: ["people", "contacts", "location"],
    searchFields: [
      "unique_id",
      "contact_name",
      "location.name",
      "pricelist_item.some.inventories.sn",
      "pricelist_item.some.inventories.unit_name",
    ],
    model: PricelistModel,
    includes: {
      location: true,
      invoice_item: true,
      pricelist_item: {
        include: {
          inventories: {
            include: {
              catalogue: true,
            },
          },
        },
      },
      pricelist_contact: true,
    },
  },
  pricelist_contact: {
    oneToMany: [],
    oneToOne: ["contacts", "pricelist"],
    searchFields: ["unique_id", "contact_name"],
    model: PricelistContactModel,
    includes: {
      contacts: true,
      pricelist: true,
    },
  },
  // END SALES
};

export default TableConfig;
