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
import AccountsModel from "../models/finance_management/AccountsModel";
import TransactionsModel from "../models/finance_management/TransactionsModel";
import BillsModel from "../models/finance_management/BillsModel";
import BillItemModel from "../models/finance_management/BillItemModel";
import InvoicesModel from "../models/finance_management/InvoicesModel";
import InvoiceItemModel from "../models/finance_management/InvoiceItemModel";
import InvoiceTaxModel from "../models/finance_management/InvoiceTaxModel";
import PaymentModel from "../models/finance_management/PaymentModel";
import BudgetsModel from "../models/finance_management/Budgets";
import TransactionItemsModel from "../models/finance_management/TransactionItemsModel";
import PurchaseOrderItemModel from "../models/PurchaseOrderItemModel";
import PricetagVariableModel from "../models/PricetagVariableModel";
import PricetagConditionModel from "../models/PricetagConditionModel";
import BanksModel from "../models/BankModel";
import BankAccountsModel from "../models/BankAccountsModel";
import PaymentTermsModel from "../models/PaymentTerms";
import CoordinatesModel from "../models/CoordinatesModel";
import TaxsModel from "../models/TaxsModel";
import TaxItemModel from "../models/TaxItemModel";
import CompaniesModel from "../models/CompaniesModel";
import MenuModel from "../models/MenuModel";
import PermissionModel from "../models/PermissionModel";
import PositionPermissionModel from "../models/PositinPermissionModel";
import UserPermissionModel from "../models/UserPermissionModel";
import LogModel from "../models/LogModel";
import MaintenanceTeamMemberModel from "../models/maintenances/MaintenanceTeamMemberModel";
import PricelistItemModel from "../models/sales/PricelistItemModel";
import PricelistVariantModel from "../models/sales/PricelistVariantModel";
import PricelistVariantTypeModel from "../models/sales/PricelistVariantTypeModel";
import PricelistPromoModel from "../models/sales/PricelistPromoModel";
import OrdersModel from "../models/sales/OrdersModel";
import OrderItemModel from "../models/sales/OrderItemModel";
import OrderItemTaxModel from "../models/sales/OrderItemTaxModel";
import ProjectsModel from "../models/sales/ProjectsModel";
import ContractsModel from "../models/sales/ContractsModel";
import RecruitmentsModel from "../models/RecruitmentsModel";
import DeliveriesModel from "../models/scm/DeliveriesModel";
import DeliveryItemModel from "../models/scm/DeliveriyItemModel";
import ReceivesModel from "../models/scm/ReceivesModel";
import ReceiveItemModel from "../models/scm/ReceiveItemModel";
import CanvassingModel from "../models/scm/CanvassingModel";
import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";
import CanvassingVendorTaxModel from "../models/scm/CanvassingVendorTax";
import PurchaseOrderItemTaxModel from "../models/scm/PurchaseOrderItemTaxModel";
import OfferItemVendorModel from "../models/OfferItemModel";
import OfferItemVendorTaxModel from "../models/OfferItemvendorTax";
import CanvassingItemVendorSummeryModel from "../models/scm/CanvassingItemVendorSummery";
import PurchaseRequestItemsModel from "../models/scm/PurchaseRequestItemsModel";
import ItemRequestTrailModel from "../models/ItemRequestTrailModel";
import AdjustmentsTransactionModel from "../models/AdjustmentsTransactionModel";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import PurchaseOrderBankModel from "../models/scm/PurchaseOrderBankModel";
import PeopleDevicesModel from "../models/PeopleDevicesModel";
import CataloguesSubtitution from "../models/CataloguesSubsitutionModel";
import SubstitutionNameModel from "../models/SubstitutionNameModel";
import ProvinceModel from "../models/ProvinceModel";
import DistrictModel from "../models/DistrictsModel";
import RegencyModel from "../models/RegencyModel";
import VillageModel from "../models/VillageModel";
import CommentsModel from "../models/CommentsModel";
import AccountRoleModel from "../models/AccountRoleModel";
import AccountMappingModel from "../models/AccountMappingModel";
import TransactionItemReferenceModel from "../models/TransactionItemReferenceModel";

const TableConfig = {
  catalogues: {
    oneToMany: [
      "inventories_catalogue",
      "inventories_location",
      "item_request",
      "tax_item",
      "offers_item_vendor",
      "order_item",
      "inquiries",
      "children",
    ],
    oneToOne: ["people", "brand"],
    searchFields: [
      // "unique_id",
      // "unique_code",
      // "brand_id",
      "name",
      "sn",
      "year",
      "description",
      "brand.name",
    ],
    model: CataloguesModel,
    includes: {
      brand: { select: { name: true } },
      children: {
        include: {
          brand: { select: { name: true } },
        },
      },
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
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      pricelist: true,
      pricetag: true,
      pricetag_item: true,
      inquiries: true,
      item_request: true,
      offers_item_vendor: true,
      stok_opname: true,
      transaction_recaps_item: true,
      offers: true,
      maintenances: true,
      maintenance_item: true,
      document: true,
      files: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  account_roles: {
    oneToMany: ["account_mappings"],
    oneToOne: ["people"],
    searchFields: ["name"],
    model: AccountRoleModel,
    includes: {
      account_mappings: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  account_mappings: {
    oneToMany: [],
    oneToOne: ["people", "account_role", "account"],
    searchFields: ["reference_id", "account_id"],
    model: AccountMappingModel,
    includes: {
      account_role: true,
      account: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  catalogues_substitutions: {
    oneToMany: [],
    oneToOne: ["catalogues"],
    searchFields: ["unique_id", "substitution_id", "catalogue_id"],
    model: CataloguesSubtitution,
    includes: {
      substitution_name: true,
      catalogues: {
        include: {
          brand: true,
        },
      },
    },
  },
  substitution_name: {
    oneToMany: [],
    oneToOne: ["substitution"],
    searchFields: ["unique_id", "subtitution_id", "name"],
    model: SubstitutionNameModel,
    includes: {
      catalogues_substitutions: true,
    },
  },

  contacts: {
    oneToMany: [
      "address",
      "purchase_order",
      "purchase_order_item",
      "inventories",
      "inventory_movement_item",
      "transaction_recaps",
      "offers",
      "pricelist_contact",
      "pricetag",
      "invoices",
      "orders",
      "children",
    ],
    oneToOne: ["people", "parent"],
    searchFields: ["unique_id", "unique_code", "internal_id", "name", "email", "phone", "website", "title", "tags"],
    model: ContactModel,
    includes: {
      people_internal: {
        include: {
          position: true,
        },
      },
      address: true,
      purchase_order: {
        include: {
          purchase_order_item: {
            include: {
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
            },
          },
        },
      },
      inventories: true,
      inventory_movement_item: true,
      transaction_recaps: true,
      offers: true,
      pricelist_contact: true,
      pricetag: true,
      invoices: true,
      orders: true,
      parent: true,
      children: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  comments: {
    oneToMany: [""],
    oneToOne: ["people"],
    searchFields: ["comment", "people.name"],
    model: CommentsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  units: {
    oneToMany: ["inventories", "item_request"],
    oneToOne: ["people"],
    searchFields: ["name"],
    model: UnitsModel,
    includes: {
      item_request: true,
      inventories: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  adjustments_transaction: {
    oneToMany: ["reference_transaction_adjustment"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "name", "unique_code"],
    model: AdjustmentsTransactionModel,
    includes: {
      reference_transaction_adjustment: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  reference_transaction_adjustment: {
    oneToMany: [],
    oneToOne: ["people", "adjustments_transaction"],
    searchFields: ["unique_id", "reference", "reference_id", "adjustment_id", "party_type", "party_id"],
    model: ReferenceTransactionAdjustmentModel,
    includes: {
      adjustments_transaction: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  item_request: {
    oneToMany: ["item_request_trail"],
    oneToOne: ["people", "catalogue", "inventory", "unit", "inquiry"],
    searchFields: ["unique_id", "catalogue_name", "unit_name", "description", "catalogue.name", "unit.name"],
    model: ItemRequestModel,
    includes: {
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      item_request_trail: true,
      inventory: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      inquiry: {
        include: {
          request_by: true,
          request_to: true,
        },
      },
      item_request_trail: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  item_request_trail: {
    oneToMany: ["purchase_order_item", "pr_purchase_order_item", "canvassing_item"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "item_request_id", "reference_id", "item_request.catalogue_name"],
    model: ItemRequestTrailModel,
    includes: {
      item_request: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
          inventory: true,
          inquiry: true,
        },
      },
      purchase_order_item: true,
      pr_purchase_order_item: true,
      canvassing_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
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
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      inventory_movement: true,
      location: true,
      transaction_recaps: true,
    },
  },
  offers: {
    oneToMany: ["offers_item_vendor"],
    oneToOne: ["people", "contact", "location"],
    searchFields: [
      "unique_id",
      "contact_id",
      "location_id",
      "sourcing_number",
      "sourcing_document",
      "unit_number",
      "notes",
      "contact.name",
      "contact.email",
      "sourcing_number",
      "notes",
      "unit_number",
    ],
    model: OffersModel,
    includes: {
      offers_item_vendor: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      contact: true,
      location: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  offers_item_vendor: {
    oneToMany: ["offers_item_vendor_tax"],
    oneToOne: ["people", "catalogue", "offer"],
    searchFields: ["unique_id", "catalogue_id", "offer_id"],
    model: OfferItemVendorModel,
    includes: {
      offer: true,
      offers_item_vendor_tax: true,
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  offers_item_vendor_tax: {
    oneToMany: [],
    oneToOne: ["people", "offers_item_vendor", "tax_item"],
    searchFields: ["unique_id", "offers_item_vendor_id", "tax_item_id"],
    model: OfferItemVendorTaxModel,
    includes: {
      offers_item_vendor: true,
      tax_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  brands: {
    oneToMany: ["parent_brand", "catalogues"],
    oneToOne: ["parent_brand"],
    searchFields: ["unique_id", "parent_id", "name", "description"],
    model: BrandsModel,
    includes: {
      parent_brand: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
            },
          },
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
  checklist: {
    oneToMany: [],
    oneToOne: [],
    searchFields: ["unique_id", "reference_id", "checklist_id"],
    model: ChecklistModel,
    includes: {
      maintenance_checklist: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
    oneToOne: ["people", "owner", "to", "location"],
    searchFields: [
      "unique_id",
      "unique_code",
      "name",
      "location.name",
      "subject",
      "reference_id",
      "note",
      "owner_id",
      "to_id",
      "owner.name",
    ],
    model: PriceTagModel,
    includes: {
      owner: true,
      to: true,
      location: true,
      pricetag_item: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
          inventory: true,
        },
      },
      pricetag_condition: {
        include: {
          operation_pricetag: true,
          variable_pricetag: true,
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
    to: true,
  },

  pricetag_item: {
    oneToMany: ["canvassing_vendor"],
    oneToOne: ["pricetag", "catalogue", "inventory"],
    searchFields: [
      // "unique_id",
      // "tag_id",
      // "catalogue_id",
      // "inventory_id",
      // "unit_id",
      "unit_name",
      "catalogue.name",
      "catalogue.sn",
      "inventory.unit_name",
      "pricetag.name",

      "pricetag.owner.name",
      // "pricetag.to_id",
    ],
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
          location: true,
          owner: true,
          to: true,
        },
      },
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      inventory: true,
      unit: true,
      canvassing_vendor: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  pricetag_variable: {
    oneToMany: ["pricetag_condition_variable", "pricetag_condition_operation"],
    oneToOne: [],
    searchFields: ["unique_id", "name", "slug"],
    model: PricetagVariableModel,
    includes: {
      pricetag_condition_variable: true,
      pricetag_condition_operation: true,
    },
  },
  pricetag_condition: {
    oneToMany: [],
    oneToOne: ["pricetag", "variable_pricetag", "operation_pricetag"],
    searchFields: ["unique_id", "tag_id", "variable", "operation", "value"],
    model: PricetagConditionModel,
    includes: {
      pricetag: true,
      variable_pricetag: true,
      operation_pricetag: true,
    },
  },
  banks: {
    oneToMany: ["bank_accounts"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "bank_name", "created_by"],
    model: BanksModel,
    includes: {
      bank_accounts: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  bank_accounts: {
    oneToMany: ["payment", "invoices", "transactions", "purchase_order_bank", "transactions_to"],
    oneToOne: ["people", "banks", "account"],
    searchFields: ["unique_id", "bank_name", "bank_id", "account_name", "account_number"],
    model: BankAccountsModel,
    includes: {
      banks: true,
      account: true,
      payment: true,
      invoices: true,
      transactions: true,
      transactions_to: true,
      purchase_order_bank: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  payment_terms: {
    oneToMany: ["bills", "invoices", "orders"],
    oneToOne: ["people"],
    searchFields: ["unique_id"],
    model: PaymentTermsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      bills: true,
      invoices: true,
      orders: true,
    },
  },
  coordinates: {
    oneToMany: [],
    oneToOne: ["people", "address"],
    searchFields: ["unique_id", "address_id", "lat", "lng"],
    model: CoordinatesModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      address: true,
    },
  },
  taxs: {
    oneToMany: ["tax_item", "invoice_tax", "order_item_tax", "canvassing_vendor_tax", "purchase_order_item_tax"],
    oneToOne: ["people", "address"],
    searchFields: ["unique_id", "tax_name", "tax_value"],
    model: TaxsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      tax_item: true,
      invoice_tax: true,
      order_item_tax: true,
      canvassing_vendor_tax: true,
      purchase_order_item_tax: true,
    },
  },
  tax_item: {
    oneToMany: [],
    oneToOne: ["people", "tax", "catalogue"],
    searchFields: ["unique_id", "catalogue_id", "tax_id", "tax_value"],
    model: TaxItemModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      tax: true,
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
    },
  },
  companies: {
    oneToMany: [],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "name", "phone", "email", "tax_id", "description"],
    model: CompaniesModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  menus: {
    oneToMany: ["menus"],
    oneToOne: ["parent"],
    searchFields: ["unique_id", "name", "parent_id", "route", "icon"],
    model: MenuModel,
    includes: {
      parent: {
        include: {
          permissions: true,
        },
      },
      menus: {
        include: {
          menus: true,
          permissions: true,
        },
      },
      permissions: {
        include: {
          approval_permission_pic: {
            include: {
              pic: true,
            },
          },
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  permissions: {
    oneToMany: ["user_permissions", "position_permissions", "approval_permission_pic"],
    oneToOne: ["menu"],
    searchFields: ["unique_id", "menu_id", "permission_name", "slug"],
    model: PermissionModel,
    includes: {
      user_permissions: true,
      position_permissions: true,
      menu: true,
      approval_permission_pic: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  position_permissions: {
    oneToMany: [],
    oneToOne: ["permission", "position"],
    searchFields: ["unique_id", "position_id", "permission_id"],
    model: PositionPermissionModel,
    includes: {
      permission: true,
      position: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  user_permissions: {
    oneToMany: [],
    oneToOne: ["permission", "people"],
    searchFields: ["id", "unique_code", "people_id", "permission_id"],
    model: UserPermissionModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      permission: true,
    },
  },
  approval_permission_pic: {
    oneToMany: [],
    oneToOne: ["permission", "people"],
    searchFields: ["unique_id", "people_id", "permission_id"],
    model: UserPermissionModel,
    includes: {
      permission: true,
      departement: true,
      position: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  logs: {
    oneToMany: [],
    oneToOne: ["people"],
    searchFields: ["unique_id", "reference", "reference_id", "action", "key", "value"],
    model: LogModel,
    includes: {
      people: true,
    },
  },

  // INVENTORIES MANAGEMENT
  inventories: {
    oneToMany: ["inventory_movement_item", "item_request"],
    oneToOne: ["catalogue", "location", "unit", "contact", "inspection_item", "maintenances", "stok_opname_item"],
    searchFields: ["unique_id", "unique_code", "unit_name", "unit.name", "catalogue.name", "location.name"],
    model: InventoriesModel,
    includes: {
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      inspection_item: true,
      inventory_movement_item: true,
      location: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      item_request: true,
      contact: true,
      maintenances: true,
      pricelists_item: true,
      stok_opname_item: true,
    },
  },
  inquiries: {
    oneToMany: ["item_request"],
    oneToOne: ["people", "location", "request_to", "request_by", "address"],
    searchFields: [
      "unique_id",
      "unique_code",
      "description",
      "item_request.some.catalogue_name",
      "location.name",
      "request_by.name",
      "request_to.name",
      "address.street",
      "address.village",
      "address.city",
      "address.regency",
      "address.province",
      "address.country",
    ],
    model: InquiriesModel,
    includes: {
      address: true,
      item_request: {
        include: {
          inventory: true,
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
          item_request_trail: {
            orderBy: {
              created_at: "desc",
            },
          },
        },
      },
      location: true,
      request_by: true,
      request_to: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      reference: {
        canvassing: true,
      },
      request_by: true,
      request_to: true,
    },
  },
  inventory_movement: {
    oneToMany: [
      "inventory_movement_item",
      "inventory_movement_item.invoice_items",
      "inventory_movement_pic",
      "inventory_movement_address",
    ],
    oneToOne: ["people", "address", "delivery"],
    searchFields: ["unique_id", "unique_code", "from_name", "to_name", "address.address_name"],
    model: InventoriyMovementModel,
    includes: {
      address: true,
      delivery: true,
      pic: true,
      inventory_movement_item: {
        include: {
          inventory: {
            include: {
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
            },
          },
          invoice_items: {
            include: {
              invoice: true,
            },
          },
        },
      },
      inventory_movement_pic: {
        include: {
          pic: true,
        },
      },
      inventory_movement_address: {
        include: {
          address: true,
        },
      },
      files: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  inventory_movement_item: {
    oneToMany: ["invoice_items"],
    oneToOne: ["unique_id", "people", "inventory", "inventory_movement", "contacts", "unit"],
    searchFields: [
      "quantity",
      "inventory_movement.from_name",
      "inventory_movement.to_name",
      "inventory_movement.address.some.address_name",
    ],
    model: InventoriyMovementItemModel,
    includes: {
      unit: true,
      inventory_movement: true,
      inventory: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      invoice_items: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  inventory_movement_pic: {
    oneToMany: [],
    oneToOne: ["inventory_movement", "contacts"],
    searchFields: [
      "pic_id",
      "inventory_movement_id",
      "inventory_movement.from_name",
      "inventory_movement.to_name",
      "inventory_movement.address.some.address_name",
    ],
    model: InventoriyMovementItemModel,
    includes: {
      pic: true,
      inventory_movement: true,
    },
  },

  inventory_movement_address: {
    oneToMany: [],
    oneToOne: ["inventory_movement", "contacts"],
    searchFields: [
      "address",
      "inventory_movement_id",
      "inventory_movement.from_name",
      "inventory_movement.to_name",
      "inventory_movement.address.some.address_name",
    ],
    model: InventoriyMovementItemModel,
    includes: {
      address: true,
      inventory_movement: true,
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
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
            },
          },
        },
      },
      location: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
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
                  parent: {
                    include: {
                      menus: {
                        orderBy: {
                          order: "asc",
                        },
                      },
                    },
                  },
                },
              },
              position_permissions: {
                include: {
                  position: true,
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
  people_devices: {
    oneToMany: [],
    oneToOne: ["people"],
    searchFields: [
      "unique_id",
      "people_id",
      "platform",
      "version",
      "identifier",
      "device_name",
      "fcm_token",
      "access_token",
    ],
    model: PeopleDevicesModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  positions: {
    oneToMany: ["people"],
    oneToOne: ["created"],
    searchFields: ["unique_id", "unique_code", "name"],
    model: PositionModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      position_permissions: true,
    },
  },
  departements: {
    oneToMany: ["people"],
    oneToOne: ["created", "people"],
    searchFields: ["unique_id", "unique_code", "name"],
    model: DepartementsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  recruitments: {
    oneToMany: [],
    oneToOne: ["people", "unique_code", "created"],
    searchFields: ["unique_id", "unique_code", "fullname", "phone", "email", "resume", "file_id"],
    model: RecruitmentsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      file: true,
    },
  },
  // END HUMAN CAPITAL

  // MAINTENANCE
  inspections: {
    oneToMany: ["inspection_item"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "inspection_name", "condition", "inventory_id"],
    model: InspectionModel,
    includes: {
      inspection_item: {
        include: {
          inventories: {
            include: {
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
              location: true,
            },
          },
          pic: true,
        },
      },
      inventory: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      responsible: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  maintenance_team_member: {
    oneToMany: [],
    oneToOne: ["people", "people_pic", "maintenance_team"],
    searchFields: ["unique_id", "pic_id", "team_id"],
    model: MaintenanceTeamMemberModel,
    includes: {
      people_pic: true,
      maintenance_team: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  // END MAINTENANCE

  // SCM
  deliveries: {
    oneToMany: ["delivery_item"],
    oneToOne: ["people", "address", "inventory_movement", "to_contact"],
    searchFields: ["unique_id", "unique_code", "to", "to_name", "address_id", "source_document"],
    model: DeliveriesModel,
    includes: {
      // to_contact: true,
      address: true,
      inventory_movement: true,
      delivery_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  delivery_items: {
    oneToMany: [],
    oneToOne: ["people", "deliveries"],
    searchFields: ["unique_id", "delivery_id", "description"],
    model: DeliveryItemModel,
    includes: {
      deliveries: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  receives: {
    oneToMany: ["receive_item"],
    oneToOne: ["people", "people_from"],
    searchFields: ["unique_id", "unique_code", "reference_id", "from", "from_name", "source_document"],
    model: ReceivesModel,
    includes: {
      people_from: true,
      receive_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  receive_item: {
    oneToMany: [],
    oneToOne: ["people", "receives"],
    searchFields: ["unique_id", "receive_id", "name", "description"],
    model: ReceiveItemModel,
    includes: {
      receives: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  purchase_request: {
    oneToMany: [],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "source_document", "requester_id", "requester.name"],
    model: PurchaseRequestModel,
    includes: {
      // purchase_request_items: {
      //   include: {
      //     item_request: {
      //       include: {
      //          catalogue:{
      //  include:{
      //   brand:{
      //     select:{
      //       name:true
      //     }
      //   }
      //  }
      // },
      //       },
      //     },
      //     unit: true,
      //   },
      // },
      // item_request: {
      //   include: {
      //      catalogue:{
      //  include:{
      //   brand:{
      //     select:{
      //       name:true
      //     }
      //   }
      //  }
      // },
      //   },
      // },
      requester: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  // purchase_request_items: {
  //   oneToMany: [],
  //   oneToOne: ["people", "requester", "item_request"],
  //   searchFields: [
  //     "unique_id",
  //     "unique_code",
  //     "purchase_request_id",
  //     "item_request_id",
  //     "catalogue_name",
  //     "item_request_number",
  //     "unit_id",
  //     "unit_name",
  //   ],
  //   model: PurchaseRequestItemsModel,
  //   includes: {
  //     item_request: {
  //       include: {
  //          catalogue:{
  //  include:{
  //   brand:{
  //     select:{
  //       name:true
  //     }
  //   }
  //  }
  // },
  //       },
  //     },
  //     purchase_request: true,
  //     canvassing_item: true,
  //     unit: true,
  //   },
  // },
  canvassing: {
    oneToMany: ["canvassing_item", "canvasing_item_vendor_summery"],
    oneToOne: ["people", "address", "checked"],
    searchFields: ["unique_id", "unique_code", "source_document", "description"],
    model: CanvassingModel,
    includes: {
      address: true,
      canvassing_item: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
          canvassing_vendor: {
            include: {
              vendor: true,
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
              unit: true,
              pricetag_item: true,
            },
          },
          item_request_trail: {
            include: {
              item_request: true,
            },
          },
        },
      },
      canvasing_item_vendor_summery: true,
      checked: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  canvassing_item: {
    oneToMany: ["canvassing_vendor", "canvassing_item_equivalent", "canvassing_vendor_equivalent"],
    oneToOne: ["people", "canvassing", "item_request_trail", "catalogue", "unit"],
    searchFields: [
      "unique_id",
      "unit_id",
      "unit_name",
      "catalogue_id",
      "catalogue_name",
      "canvassing_id",
      "item_request_trail_id",
    ],
    model: CanvassingItemModel,
    includes: {
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      canvassing: true,
      canvassing_vendor: {
        include: {
          vendor: {
            select: {
              unique_id: true,
              unique_code: true,
              name: true,
              email: true,
              phone: true,
              website: true,
              is_company: true,
              tags: true,
            },
          },
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
        },
      },
      item_request_trail: {
        include: {
          item_request: true,
        },
      },
      equivalent: true,
      canvassing_item_equivalent: true,
      canvassing_vendor_equivalent: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  canvassing_vendor: {
    oneToMany: ["canvassing_vendor_tax"],
    oneToOne: ["people", "canvassing_item", "vendor", "catalogue", "equivalent"],
    searchFields: [
      "unique_id",
      "canvassing_item_id",
      "offer_item_id",
      "vendor_id",
      "catalogue_id",
      "sourcing_document",
      "addtional_information",
    ],
    model: CanvassingVendorModel,
    includes: {
      canvassing_item: {
        include: {
          item_request_trail: true,
          canvassing: true,
        },
      },
      canvassing_vendor_tax: true,
      vendor: true,
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      pricetag_item: true,
      equivalent: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  canvassing_vendor_tax: {
    oneToMany: [],
    oneToOne: ["people", "canvassing_vendor", "taxs"],
    searchFields: ["unique_id", "canvassing_vendor_id", "tax_id", "tax_value", "tax_name"],
    model: CanvassingVendorTaxModel,
    includes: {
      taxs: true,
      canvassing_vendor: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  canvassing_item_vendor_summery: {
    oneToMany: [],
    oneToOne: ["people", "vendor", "canvasing"],
    searchFields: ["unique_id", "canvassing_id", "vendor_id", "note"],
    model: CanvassingItemVendorSummeryModel,
    includes: {
      canvassing: true,
      vendor: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  purchase_order: {
    oneToMany: ["purchase_order_item"],
    oneToOne: ["people", "vendor", "address"],
    searchFields: ["unique_id", "unique_code", "vendor_name", "pic_name"],
    model: PurchaseOrder,
    includes: {
      purchase_order_item: {
        include: {
          catalogue: {
            include: {
              brand: {
                select: {
                  name: true,
                },
              },
              document: true,
            },
          },
          item_request_trail: {
            include: {
              item_request: true,
            },
          },
          pricetag_item: {
            include: {
              pricetag: true,
            },
          },
          pr_item_request_trail: true,
        },
      },
      address: true,
      vendor: {
        include: {
          address: true,
        },
      },
      pic: true,
      bills: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  purchase_order_item: {
    oneToMany: ["bill_item", "purchase_order_item_tax"],
    oneToOne: ["purchase_order", "catalogue", "unit", "vendor", "item_request_trail", "pr_item_request_trail"],
    searchFields: [
      "unique_id",
      "order_id",
      "vendor_id",
      "item_request_trail_id",
      "catalogue_id",
      "catalogue_name",
      "unit_id",
      "unit_name",
      "sourcing_document",
      "additional_information",
    ],
    model: PurchaseOrderItemModel,
    includes: {
      purchase_order: {
        include: {
          address: true,
          vendor: true,
          pic: true,
        },
      },
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      unit: true,
      vendor: true,
      item_request_trail: true,
      pr_item_request_trail: true,
      purchase_order_item_tax: true,
      bill_item: true,
      pricetag_item: {
        include: {
          pricetag: true,
        },
      },
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  purchase_order_item_tax: {
    oneToMany: [],
    oneToOne: ["people", "purchase_order_item", "taxs"],
    searchFields: ["unique_id", "purchase_order_item_id", "tax_id", "tax_name"],
    model: PurchaseOrderItemTaxModel,
    includes: {
      purchase_order_item: true,
      taxs: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  purchase_order_bank: {
    oneToMany: [],
    oneToOne: ["people", "bank"],
    searchFields: ["unique_id", "bank_account_id", "reference_id", "bank_account_name"],
    model: PurchaseOrderBankModel,
    includes: {
      bank: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      pricelist_item: {
        include: {
          inventories: {
            include: {
              catalogue: {
                include: {
                  brand: {
                    select: {
                      name: true,
                    },
                  },
                  document: true,
                },
              },
            },
          },
        },
      },
      pricelist_contact: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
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
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  pricelist_item: {
    oneToMany: ["order_item", "invoice_item", "pricelist_variant"],
    oneToOne: ["people", "pricelist_promo", "inventories", "pricelist"],
    searchFields: ["unique_id", "pricelist_id", "inventory_id"],
    model: PricelistItemModel,
    includes: {
      inventories: true,
      pricelist: true,
      order_item: true,
      pricelist_variant: true,
      pricelist_promo: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  pricelist_variant: {
    oneToMany: [],
    oneToOne: ["pricelist_item", "pricelist_variant_type"],
    searchFields: [
      "unique_id",
      "pricelist_variant_type_id",
      "pricelist_item_id",
      "pricelist_variant_name",
      "variant_value",
    ],
    model: PricelistVariantModel,
    includes: {
      pricelist_item: true,
      pricelist_variant_type: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  pricelist_variant_type: {
    oneToMany: ["pricelist_variant"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "variant_name", "description"],
    model: PricelistVariantTypeModel,
    includes: {
      pricelist_variant: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  pricelist_promo: {
    oneToMany: [],
    oneToOne: ["people", "pricelist_item"],
    searchFields: ["unique_id", "item_id"],
    model: PricelistPromoModel,
    includes: {
      pricelist_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  orders: {
    oneToMany: ["order_item"],
    oneToOne: ["people", "payment_term", "delivery_address", "billing_address", "customer"],
    searchFields: [
      "unique_id",
      "unique_code",
      "customer_id",
      "customer_name",
      "delivery_address_id",
      "billing_address_id",
      "payment_term_id",
    ],
    model: OrdersModel,
    includes: {
      customer: true,
      delivery_address: true,
      billing_address: true,
      payment_term: true,
      order_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  order_item: {
    oneToMany: [],
    oneToOne: ["people", "catalogue", "orders", "pricelist_item"],
    searchFields: [
      "unique_id",
      "order_id",
      "catalogue_id",
      "pricelist_id",
      "pricelist_varian_name",
      "pricelist_varian_value",
      "uom",
    ],
    model: OrderItemModel,
    includes: {
      catalogue: {
        include: {
          brand: {
            select: {
              name: true,
            },
          },
          document: true,
        },
      },
      orders: true,
      pricelist_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  order_item_tax: {
    oneToMany: [],
    oneToOne: ["people", "taxs"],
    searchFields: ["unique_id", "tax_id", "tax_name"],
    model: OrderItemTaxModel,
    includes: {
      taxs: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  projects: {
    oneToMany: ["contracts"],
    oneToOne: ["created", "people_pic"],
    searchFields: ["unique_id", "project_name", "person_responsible", "description"],
    model: ProjectsModel,
    includes: {
      people_pic: true,
      contracts: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  contracts: {
    oneToMany: [],
    oneToOne: ["created", "client", "projects"],
    searchFields: ["unique_id", "unique_code", "project_id", "client_id", "client_name", "document_path"],
    model: ContractsModel,
    includes: {
      projects: true,
      client: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  // END SALES

  // FINANCE
  accounts: {
    oneToMany: ["children", "transaction", "account_mappings"],
    oneToOne: ["parent"],
    searchFields: ["unique_id", "parent_id", "code", "name"],
    model: AccountsModel,
    includes: {
      account_mappings: {
        include: {
          account_role: true,
        },
      },
      invoices: true,
      transction: true,
      bank_accounts: true,
      parent: true,
      children: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  bills: {
    oneToMany: ["bill_item"],
    oneToOne: ["address", "payment_term"],
    searchFields: [
      "unique_id",
      "unique_code",
      "vendor_id",
      "vendor_name",
      "address_id",
      "to",
      "to_name",
      "order_reference",
      "account_bank_name",
      "account_bank_number",
      "payment_term_id",
    ],
    model: BillsModel,
    includes: {
      purchase_order: true,
      payment_term: true,
      address: true,
      bill_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  bill_item: {
    oneToMany: [],
    oneToOne: ["people", "bills"],
    searchFields: ["unique_id", "unique_code", "bill_id", "item_id", "item_name"],
    model: BillItemModel,
    includes: {
      bills: true,
      purchase_order_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  invoices: {
    oneToMany: ["invoice_item"],
    oneToOne: ["people", "customer", "account", "bank_account", "billing_address", "vendor", "vendor_address"],
    searchFields: [
      "unique_id",
      "reference_id",
      "reference_number",
      "source_document",
      "unique_code",
      // "customer_id",
      "customer_name",
      // "vendor_id",
      "vendor_name",
      // "vendor_address_id",
      "approved_by_name",
      // "billing_address_id",
      // "account_id",
      "account_name",
      "recipient_bank",
      "account_bank_name",
      "account_bank_number",
    ],

    model: InvoicesModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
      account: true,
      customer: true,
      vendor: true,
      pic: true,
      approved: {
        include: {
          position: {
            select: {
              name: true,
            },
          },
        },
      },
      vendor_address: true,
      invoice_item: true,
      billing_address: true,
      bank_account: true,
      payment_terms: true,
    },
  },
  invoice_item: {
    oneToMany: [],
    oneToOne: ["people", "unit", "invoice_tax", "invoice"],
    searchFields: ["unique_id", "unique_code", "item_id", "item_name", "unit_id", "unit_name"],
    model: InvoiceItemModel,
    includes: {
      unit: true,
      invoice: true,
      invoice_tax: true,
      inventory_movement_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  invoice_tax: {
    oneToMany: [],
    oneToOne: ["invoice_item", "tax"],
    searchFields: ["unique_id", "invoice_item_id", "tax_id", "tax_name"],
    model: InvoiceTaxModel,
    includes: {
      invoice_item: true,
      tax: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  payment: {
    oneToMany: [],
    oneToOne: ["bank_accounts", "people"],
    searchFields: ["unique_id", "unique_code", "account_bank_name", "account_bank_number", "memo"],
    model: PaymentModel,
    includes: {
      bank_accounts: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  budgets: {
    oneToMany: [],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "budget_name", "description"],
    model: BudgetsModel,
    includes: {
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  transactions: {
    oneToMany: ["transaction_items"],
    oneToOne: ["people", "account"],
    searchFields: [
      "unique_id",
      "unique_code",
      "recipient_bank",
      "account_bank_name",
      "account_bank_number",
      "description",
      "account_id",
      "account_name",
    ],
    model: TransactionsModel,
    includes: {
      account: true,
      transaction_items: {
        include: {
          transaction_item_references: true,
          account: true,
        },
      },
      bank_account: true,
      account_to: true,
      bank_account_to: true,
      files: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },
  transaction_items: {
    oneToMany: [],
    oneToOne: ["people", "transaction"],
    searchFields: [
      "unique_id",
      "transaction_id",
      "reference_id",
      "reference_value",
      "description",
      "transaction.account_bank_name",
      "transaction.account_bank_to_name",
      "account.code",
      "account.name",
    ],
    model: TransactionItemsModel,
    includes: {
      transaction: true,
      transaction_item_references: true,
      account: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  transaction_item_reference: {
    oneToMany: [],
    oneToOne: ["people", "transaction_item"],
    searchFields: [],
    model: TransactionItemReferenceModel,
    includes: {
      transaction_item: true,
      people: {
        select: {
          unique_id: true,
          name: true,
          phone: true,
        },
      },
    },
  },

  // END FINANCE

  districts: {
    oneToMany: ["villages"],
    oneToOne: ["regencies"],
    searchFields: ["id", "regency_id", "name", "kode_jne"],
    model: DistrictModel,
    includes: {
      villages: true,
      regencies: true,
    },
  },
  regencies: {
    oneToMany: ["districts"],
    oneToOne: ["province"],
    searchFields: ["id", "province_id", "name"],
    model: RegencyModel,
    includes: {
      districts: true,
      province: true,
    },
  },
  provinces: {
    oneToMany: ["regencies"],
    oneToOne: [],
    searchFields: ["id", "name"],
    model: ProvinceModel,
    includes: {
      regencies: true,
    },
  },
  villages: {
    oneToMany: [],
    oneToOne: ["districts"],
    searchFields: ["id", "district_id"],
    model: VillageModel,
    includes: {
      districts: true,
    },
  },
};

export default TableConfig;
