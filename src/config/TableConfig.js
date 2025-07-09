import CataloguesModel from "../models/CataloguesModel";
import InventoriesModel from "../models/inventory_management/InventoriesModel";
import InventoriyMovementModel from "../models/inventory_management/InventoriesMovementModel";
import InventoriyMovementItemModel from "../models/inventory_management/InventoryMovementItemModel";
import PeopleModel from "../models/PeopleModel";

const TableConfig = {
  catalogues: {
    oneToMany: ["inventories_catalogue", "inventories_location"],
    oneToOne: ["people", "brand"],
    searchFields: ["unique_id", "unique_code", "name", "description", "unique_code"],
    model: CataloguesModel,
    includes: {
      inventories_catalogue: true,
      inventories_location: true,
    },
  },
  people: {
    oneToMany: ["catalogues", "inventories", "inventory_movement", "inventory_movement_item"],
    oneToOne: [],
    searchFields: ["unique_id", "unique_code", "name", "email", "phone"],
    model: PeopleModel,
    includes: {
      catalogues: true,
      inventories: true,
      inventory_movement: {
        include: {
          inventory_movement_item: true,
        },
      },
    },
  },
  inventories: {
    oneToMany: ["inventory_movement_item"],
    oneToOne: ["catalogue", "location"],
    searchFields: ["unique_id", "unique_code", "catalogue_id", "location_id", "catalogue.name", "location.name", "sn"],
    model: InventoriesModel,
    includes: {
      catalogue: true,
      inventory_movement_item: true,
      location: true,
      files: true,
    },
  },
  inventory_movement: {
    oneToMany: ["inventory_movement_item"],
    oneToOne: ["people"],
    searchFields: ["unique_id", "unique_code", "reference_id", "from_name", "to_name", "from", "to"],
    model: InventoriyMovementModel,
    includes: {
      inventory_movement_item: {
        include: {
          inventory: {
            include: {
              catalogue: true,
              location: true,
            },
          },
        },
      },
      files: true,
    },
  },
  inventory_movement_item: {
    oneToMany: [],
    oneToOne: ["unique_id", "people", "inventory", "inventory_movement"],
    searchFields: ["unique_id", "inventory_id", "sn", "inventory_movement.from_name", "inventory_movement.to_name"],
    model: InventoriyMovementItemModel,
    includes: {
      inventory: {
        include: {
          catalogue: true,
          location: true,
        },
      },
      inventory_movement: {
        include: {
          files: true,
        },
      },
    },
  },
};

export default TableConfig;
