
CREATE TABLE `logs` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `timestamp` int NOT NULL,
  `user_id` int NOT NULL,
  `reference` varchar(255) NOT NULL,
  `reference_id` varchar(255) NOT NULL,
  `action` varchar(255) NOT NULL,
  `key` varchar(255) NOT NULL,
  `value` varchar(255),
  `version` int NOT NULL DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `catalogues` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `brand_id` int DEFAULT null,
  `year` char(4) DEFAULT null,
  `SN` varchar(255) DEFAULT null,
  `description` text,
  `berat` double DEFAULT 0,
  `volume` double DEFAULT 0,
  `varsion` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `offers` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `vendor_id` int NOT NULL,
  `sourcing_number` varchar(255) DEFAULT null,
  `sourcing_document` varchar(255) DEFAULT null,
  `warranty` double DEFAULT null,
  `warranty_unit` enum('hari', 'minggu', 'bulan', 'tahun') DEFAULT 'hari',
  `discount` double DEFAULT 0,
  `discount_unit` enum('price', 'percent') DEFAULT 'price',
  `delivery_time` int DEFAULT 0,
  `delivery_unit_time` enum('hari', 'minggu', 'bulan', 'tahun') DEFAULT 'hari',
  `delivery_cost` double DEFAULT null,
  `order_deadline` int DEFAULT 0,
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);


CREATE TABLE `tax_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `catalogue_id` int NOT NULL,
  `tax_id` int NOT NULL,
  `tax_value` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `taxs` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `tax_name` varchar(255) NOT NULL,
  `tax_value` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `offers_item_vendor` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `catalogue_id` int NOT NULL,
  `offer_id` int NOT NULL,
  `quantity` double DEFAULT 1,
  `price` double DEFAULT 0,
  `warranty` double DEFAULT 0,
  `warranty_unit` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `discount` double DEFAULT 0,
  `discount_unit` enum('price','percent') DEFAULT null,
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `companies` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `logo` varchar(255) DEFAULT null,
  `unique_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `phone` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `tax_id` varchar(255) DEFAULT null,
  `description` TEXT,
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `banks` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `bank_name` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `bank_accounts` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `bank_id` int DEFAULT null,
  `bank_name` varchar(255) NOT NULL,
  `account_name` varchar(255) NOT NULL,
  `account_number` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `company_address` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `address_id` int NOT NULL,
  `company_id` int NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `offers_item_vendor_tax` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `offers_item_vendor_id` int NOT NULL,
  `tax_item` int NOT NULL,
  `tax_value` double DEFAULT 0,
  `tax_amount` double DEFAULT 0,
  `include` boolean DEFAULT false,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `brands` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `parent_id` int DEFAULT null,
  `name` varchar(255) NOT NULL,
  `description` text,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `coordinates` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `address_id` int NOT NULL,
  `lat` double DEFAULT 0,
  `lng` double DEFAULT 0,
  `coordinate` POINT NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `units` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `address` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `contact_id` int NOT NULL,
  `contact_name` varchar(255) NOT NULL,
  `address_name` varchar(255) NOT NULL,
  `street` text,
  `village_id` varchar(255) NOT NULL,
  `village` varchar(255) DEFAULT null,
  `city` varchar(255) DEFAULT null,
  `regency` varchar(255) DEFAULT null,
  `province` varchar(255) DEFAULT null,
  `country` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `menus` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `parent_id` int,
  `route` varchar(255) NOT NULL,
  `icon` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `permissions` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `menu_id` varchar(255),
  `permission_name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `positionPermission` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `position_id` int,
  `permission_id` int,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `userPermissions` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_code` varchar(255) NOT NULL,
  `people_id` int,
  `permission_id` int
);

CREATE TABLE `item_request` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `catalogue_id` int DEFAULT null,
  `catalogue_name` varchar(255) NOT NULL,
  `inventory_id` int DEFAULT null,
  `catalogue_version` int DEFAULT 1,
  `description` text,
  `inquiry_id` int NOT NULL,
  `purchase_request_id` int DEFAULT null,
  `quantity` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `payment_terms` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `value` double NOT NULL,
  `unit` enum('hari','minggu','bulan') DEFAULT 'hari',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inventories` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `catalogue_id` int NOT NULL,
  `location_id` int NOT NULL,
  `is_traceable` boolean DEFAULT false,
  `sn` varchar(255) DEFAULT null,
  `unit_id` int DEFAULT null,
  `unit_name` varchar(255) NOT NULL,
  `quantity` double DEFAULT 0,
  `cost` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inquiries` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `date` int NOT NULL,
  `reference` enum('internal','repair','sales') NOT NULL,
  `reference_id` int NOT NULL,
  `status` enum('draft','pending','cancel','done') DEFAULT 'draft',
  `priority` enum('hight','medium','low') DEFAULT 'low',
  `description` TEXT,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inventory_movement` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `type` enum('out','in') DEFAULT 'out',
  `reference` enum('inquiry','receives') DEFAULT null,
  `reference_id` int DEFAULT null,
  `from` int DEFAULT null,
  `from_name` varchar(255) NOT NULL,
  `from_version` int NOT NULL,
  `to` int DEFAULT null,
  `to_name` varchar(255) NOT NULL,
  `to_version` int DEFAULT 1,
  `status` enum('draft','waiting','ready','delivery','done') DEFAULT 'draft',
  `address_id` int DEFAULT null,
  `address_version` int DEFAULT 1,
  `delivery_id` int DEFAULT null,
  `scheduled_date` int DEFAULT null,
  `source_document` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inventory_movement_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `movement_id` int NOT NULL,
  `inventory_id` int NOT NULL,
  `quantity` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `pricelists` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `inventory_id` int NOT NULL,
  `selling_price` double DEFAULT 1,
  `stok` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `pricelist_varian_type` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `varian_name` varchar(255) NOT NULL,
  `description` text,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `pricelist_variant` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `pricelist_varian_id` int NOT NULL,
  `pricelist_id` int NOT NULL,
  `pricelist_varian_name` varchar(255) NOT NULL,
  `varian_value` varchar(255) NOT NULL,
  `selling_price` double NOT NULL,
  `stok` int DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `orders` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `order_date` int NOT NULL,
  `customer_id` int NOT NULL,
  `customer_name` varchar(255) NOT NULL,
  `customer_version` int DEFAULT 1,
  `delivery_address_id` int NOT NULL,
  `delivery_address_version` int NOT NULL,
  `bulling_address_version` int DEFAULT 1,
  `billing_address_id` int NOT NULL,
  `payment_method` enum('cash','bank') DEFAULT 'cash',
  `is_tempo` boolean DEFAULT false,
  `payment_term_id` int DEFAULT null,
  `payment_term_value` varchar(255) DEFAULT null,
  `payment_term_unit` varchar(255) DEFAULT null,
  `total_amount` double DEFAULT 0,
  `status` enum('draft','pending','processed','shipped','cancelled') DEFAULT 'draft',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `order_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `order_id` int NOT NULL,
  `catalogue_id` int DEFAULT null,
  `catalogue_version` int DEFAULT 1,
  `pricelist_id` int DEFAULT null,
  `pricelist_varian_name` varchar(255) DEFAULT null,
  `pricelist_varian_value` varchar(255) DEFAULT null,
  `uom` varchar(255) NOT NULL,
  `quantity` double DEFAULT 0,
  `price` double DEFAULT 0,
  `total_amount` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `order_item_tax` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `tax_id` int DEFAULT null,
  `tax_name` varchar(255) NOT NULL,
  `tax_value` double DEFAULT 0,
  `tax_amount` double DEFAULT 0,
  `inclue` boolean DEFAULT false,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `projects` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `project_name` varchar(255) NOT NULL,
  `person_responsible` int NOT NULL,
  `start_date` int NOT NULL,
  `end_date` int NOT NULL,
  `description` TEXT,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `contracts` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `project_id` int NOT NULL,
  `client_id` int NOT NULL,
  `client_name` varchar(255) NOT NULL,
  `client_version` int DEFAULT 1,
  `start_date` int NOT NULL,
  `end_date` int NOT NULL,
  `status` enum('draft','active','completed','exipred') DEFAULT 'draft',
  `document_path` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inspections` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `inspection_name` varchar(255) NOT NULL,
  `inspection_date` int NOT NULL,
  `condition` varchar(255) NOT NULL,
  `status` enum('draft','progress','repair','cancel','done') NOT NULL DEFAULT 'draft',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `inspection_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `inspection_id` int NOT NULL,
  `inventory_id` int NOT NULL,
  `pic` int NOT NULL,
  `condition` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `maintenance_team` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `note` text,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `maintenance_team_member` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `team_id` int,
  `pic_id` int,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `maintenances` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `inspection_item_id` int NOT NULL,
  `maintenance_date` int NOT NULL,
  `team_id` int DEFAULT null,
  `responsible_id` int DEFAULT null,
  `duration` varchar(255) DEFAULT null,
  `start_date` int DEFAULT null,
  `end_date` int DEFAULT null,
  `is_repeate` boolean DEFAULT false,
  `repeate_unit` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `repeate_value` int DEFAULT 0,
  `priority` enum('hight','medium','low') DEFAULT 'low',
  `status` enum('draft','pending','progress','done') DEFAULT 'draft',
  `type` enum('preventive','corrective') DEFAULT 'preventive',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `contacts` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `is_personal` boolean NOT NULL,
  `is_company` boolean NOT NULL,
  `internal_id` int DEFAULT null,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) DEFAULT null,
  `phone` varchar(255) DEFAULT null,
  `tax_id` varchar(255) DEFAULT null,
  `website` varchar(255) DEFAULT null,
  `title` varchar(255) DEFAULT null,
  `tags` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `people` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) DEFAULT null,
  `phone` varchar(255) NOT NULL,
  `password` varchar(255) NOT NULL,
  `join_date` int NOT NULL,
  `gender` enum('pria','wanita') NOT NULL,
  `departement_id` int DEFAULT null,
  `position_id` int DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `departements` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `positions` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `recruitments` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `application_date` int NOT NULL,
  `fullname` varchar(255) NOT NULL,
  `phone` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `resume` varchar(255) DEFAULT null,
  `status` enum('submitted','reviewed','interviewed','hired','rejected') DEFAULT 'submitted',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `deliveries` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `to` int DEFAULT null,
  `to_name` varchar(255) NOT NULL,
  `to_version` int DEFAULT 1,
  `address_id` int NOT NULL,
  `address_version` int DEFAULT 1,
  `status` enum('draft','waiting','progress','done') DEFAULT 'draft',
  `scheduled_date` int,
  `source_document` varchar(255),
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `delivery_items` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `delivery_id` int NOT NULL,
  `description` text,
  `quantity` double DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `receives` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `reference` enum('po') DEFAULT null,
  `reference_id` int DEFAULT null,
  `from` int,
  `from_name` varchar(255) NOT NULL,
  `from_version` int DEFAULT 1,
  `status` enum('check','done') DEFAULT 'check',
  `date` int NOT NULL,
  `source_document` varchar(255) DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `receive_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `receive_id` int NOT NULL,
  `name` text NOT NULL,
  `description` text,
  `quantity` double DEFAULT null,
  `status` enum('check','done','cancelled') DEFAULT 'check',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `purchase_request` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `order_deadline` int DEFAULT null,
  `priority` enum('hight','medium','low') DEFAULT 'low',
  `source_document` varchar(255) DEFAULT null,
  `description` TEXT,
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `canvassing` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `source_document` varchar(255) DEFAULT null,
  `description` text,
  `status` enum('draft','pending_approval','cancel') DEFAULT 'draft',
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `canvassing_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `canvassing_id` int NOT NULL,
  `item_request_id` int NOT NULL,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `canvassing_vendor` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `canvassing_item_id` int NOT NULL,
  `offer_item_id` int NOT NULL,
  `offer_item_name` varchar(255) NOT NULL,
  `offer_vendor_name` varchar(255) NOT NULL,
  `offer_item_version` int NOT NULL,
  `quantity` double DEFAULT 0,
  `unit_price` double DEFAULT 0,
  `total_price` double DEFAULT 0,
  `is_warranty` boolean NOT NULL,
  `warranty` double DEFAULT 0,
  `warranty_unit` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `discount` double DEFAULT 0,
  `discount_unit` enum('price','percent') DEFAULT null,
  `delivery_time` int DEFAULT 0,
  `delivery_unit_time` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `delivery_cost` double DEFAULT 0,
  `sourcing_document` varchar(255) DEFAULT null,
  `additinal_information` text,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `canvassing_vendor_tax` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `canvassing_vendor_id` int NOT NULL,
  `tax_id` int NOT NULL,
  `tax_name` varchar(255) NOT NULL,
  `tax_value` double DEFAULT 0,
  `tax_amount` double DEFAULT 0,
  `include` boolean,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `purchase_order` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `vendor_id` int NOT NULL,
  `vendor_name` varchar(255) NOT NULL,
  `vendor_version` int DEFAULT 1,
  `source_document` varchar(255) DEFAULT null,
  `total_price` double DEFAULT 0,
  `delivery_address_id` int NOT NULL,
  `delivery_address_version` int DEFAULT 1,
  `expected_arrival` int DEFAULT null,
  `date` int DEFAULT null,
  `is_discount` boolean DEFAULT false,
  `discount` double DEFAULT 0,
  `discount_unit` enum('price','percent') DEFAULT null,
  `delivery_cost` double DEFAULT 0,
  `additinal_information` text,
  `status` enum('draft','waiting','approve','done','cancelled') DEFAULT 'draft',
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `purchase_order_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `order_id` int NOT NULL,
  `vendor_id` int NOT NULL,
  `vendor_version` int DEFAULT 1,
  `canvassing_vendor_id` int DEFAULT null,
  `catalogue_id` int DEFAULT null,
  `catalogue_name` varchar(255) NOT NULL,
  `catalogue_version` int DEFAULT 1,
  `quantity` double DEFAULT 0,
  `unit_price` double DEFAULT 0,
  `total_price` double DEFAULT 0,
  `is_warranty` boolean DEFAULT false,
  `warranty` double DEFAULT 0,
  `warranty_unit` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `is_discount` boolean DEFAULT false,
  `discount` double DEFAULT null,
  `discount_unit` enum('price','percent') DEFAULT null,
  `delivery_time` int DEFAULT null,
  `delivery_unit_time` enum('hari','minggu','bulan','tahun') DEFAULT null,
  `delivery_cost` double DEFAULT 0,
  `sourcing_document` varchar(255) DEFAULT null,
  `additinal_information` text,
  `version` int DEFAULT 1,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `purchase_order_item_tax` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `purchase_order_item_id` int,
  `tax_id` int,
  `tax_name` varchar(255) NOT NULL,
  `tax_value` double DEFAULT 0,
  `tax_amount` double DEFAULT 0,
  `include` boolean,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `bills` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `vendor_id` int NOT NULL,
  `vendor_name` varchar(255) NOT NULL,
  `address_id` int NOT NULL,
  `address_version` int DEFAULT 1,
  `bill_date` int DEFAULT null,
  `posted_date` int DEFAULT null,
  `to` int DEFAULT null,
  `to_name` varchar(255) NOT NULL,
  `to_version` int DEFAULT 1,
  `to_address_id` int NOT NULL,
  `to_address_version` int DEFAULT 1,
  `order_reference` varchar(255) DEFAULT null,
  `recipient_bank` int,
  `accont_bank_name` varchar(255) NOT NULL,
  `account_bank_number` varchar(255) NOT NULL,
  `due_date` int DEFAULT null,
  `tempo` boolean,
  `payment_term_id` int,
  `payment_term_vaue` double DEFAULT null,
  `payment_term_unit` varchar(255) DEFAULT null,
  `payment_method` enum('cash','bank') NOT NULL,
  `status` enum('draft','unpaid','paid') DEFAULT null,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `bill_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `bill_id` int NOT NULL,
  `po_item_id` int NOT NULL,
  `catalogue_id` int DEFAULT null,
  `catalogue_name` varchar(255) NOT NULL,
  `catalogue_version` int DEFAULT 1,
  `quantity` double DEFAULT 0,
  `unit_price` double DEFAULT 0,
  `amount` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `invoices` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `order_id` int DEFAULT null,
  `source_document` varchar(255) DEFAULT null,
  `unique_code` varchar(255) DEFAULT 'DRAFT',
  `customer_id` int NOT NULL,
  `customer_name` varchar(255) NOT NULL,
  `customer_version` int DEFAULT 1,
  `billing_address_id` int NOT NULL,
  `billing_address_version` int DEFAULT 1,
  `invoice_date` int DEFAULT null,
  `due_date` int NOT NULL,
  `is_tempo` boolean DEFAULT false,
  `payment_term_id` int DEFAULT null,
  `payment_term_value` int DEFAULT null,
  `payment_term_unit` varchar(255) DEFAULT null,
  `payment_method` enum('cash','bank') DEFAULT 'cash',
  `recipient_bank` int NOT NULL,
  `accont_bank_name` varchar(255) DEFAULT null,
  `account_bank_number` varchar(255) DEFAULT null,
  `status` enum('draft','unpaid','paid') DEFAULT 'draft',
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `invoice_item` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `catalogue_id` int,
  `catalogue_version` int DEFAULT 1,
  `catalogue_name` varchar(255) NOT NULL,
  `pricelist_id` int DEFAULT null,
  `pricelist_varian_name` varchar(255) DEFAULT null,
  `pricelist_varian_value` varchar(255) DEFAULT null,
  `pricelist_varian_id` int DEFAULT null,
  `uom` varchar(255) NOT NULL,
  `quantity` double DEFAULT 1,
  `price` double DEFAULT 0,
  `total_amount` double DEFAULT 0,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `invoice_tax` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `inovoice_item_id` int NOT NULL,
  `tax_id` int NOT NULL,
  `tax_name` varchar(255) NOT NULL,
  `tax_value` double DEFAULT 0,
  `tax_amount` double DEFAULT 0,
  `include` boolean DEFAULT false,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `payment` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255),
  `reference` enum('bill','invoice') DEFAULT 'bill',
  `reference_id` int NOT NULL,
  `payment_method` enum('cash','bank') DEFAULT 'cash',
  `recipient_bank` int DEFAULT null,
  `accont_bank_name` varchar(255) DEFAULT null,
  `account_bank_number` varchar(255) DEFAULT null,
  `amount` double DEFAULT 0,
  `payment_date` int NOT NULL,
  `memo` TEXT,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

CREATE TABLE `budgets` (
  `id` int PRIMARY KEY AUTO_INCREMENT,
  `unique_id` varchar(255) NOT NULL,
  `unique_code` varchar(255) NOT NULL,
  `budget_name` varchar(255) NOT NULL,
  `periode` enum('monthly','overall') DEFAULT 'monthly',
  `budget` double DEFAULT 0,
  `description` TEXT,
  `created_at` int NOT NULL,
  `created_by` int NOT NULL,
  `updated_at` int NOT NULL
);

ALTER TABLE `logs` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `catalogues` ADD FOREIGN KEY (`brand_id`) REFERENCES `brands` (`id`);

ALTER TABLE `catalogues` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `offers` ADD FOREIGN KEY (`vendor_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `offers` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `tax_item` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `tax_item` ADD FOREIGN KEY (`tax_id`) REFERENCES `taxs` (`id`);

ALTER TABLE `tax_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `taxs` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `offers_item_vendor` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `offers_item_vendor` ADD FOREIGN KEY (`offer_id`) REFERENCES `offers` (`id`);

ALTER TABLE `offers_item_vendor` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `companies` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `banks` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `bank_accounts` ADD FOREIGN KEY (`bank_id`) REFERENCES `banks` (`id`);

ALTER TABLE `bank_accounts` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `company_address` ADD FOREIGN KEY (`address_id`) REFERENCES `address` (`id`);

ALTER TABLE `company_address` ADD FOREIGN KEY (`company_id`) REFERENCES `companies` (`id`);

ALTER TABLE `company_address` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `offers_item_vendor_tax` ADD FOREIGN KEY (`offers_item_vendor_id`) REFERENCES `offers_item_vendor` (`id`);

ALTER TABLE `offers_item_vendor_tax` ADD FOREIGN KEY (`tax_item`) REFERENCES `tax_item` (`id`);

ALTER TABLE `offers_item_vendor_tax` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `brands` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `coordinates` ADD FOREIGN KEY (`address_id`) REFERENCES `address` (`id`);

ALTER TABLE `coordinates` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inventories` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `inventories` ADD FOREIGN KEY (`location_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `inventories` ADD FOREIGN KEY (`unit_id`) REFERENCES `units` (`id`);

ALTER TABLE `inventories` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `units` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `pricelists` ADD FOREIGN KEY (`inventory_id`) REFERENCES `inventories` (`id`);

ALTER TABLE `pricelists` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `pricelist_varian_type` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `pricelist_variant` ADD FOREIGN KEY (`pricelist_varian_id`) REFERENCES `pricelist_varian_type` (`id`);

ALTER TABLE `pricelist_variant` ADD FOREIGN KEY (`pricelist_id`) REFERENCES `pricelists` (`id`);

ALTER TABLE `pricelist_variant` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inspections` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inspection_item` ADD FOREIGN KEY (`inspection_id`) REFERENCES `inspections` (`id`);

ALTER TABLE `inspection_item` ADD FOREIGN KEY (`inventory_id`) REFERENCES `inventories` (`id`);

ALTER TABLE `inspection_item` ADD FOREIGN KEY (`pic`) REFERENCES `people` (`id`);

ALTER TABLE `inspection_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `contacts` ADD FOREIGN KEY (`internal_id`) REFERENCES `people` (`id`);

ALTER TABLE `contacts` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `address` ADD FOREIGN KEY (`contact_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `address` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `people` ADD FOREIGN KEY (`departement_id`) REFERENCES `departements` (`id`);

ALTER TABLE `people` ADD FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`);

ALTER TABLE `people` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `menus` ADD FOREIGN KEY (`parent_id`) REFERENCES `menus` (`id`);

ALTER TABLE `menus` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `permissions` ADD FOREIGN KEY (`menu_id`) REFERENCES `menus` (`id`);

ALTER TABLE `permissions` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `positionPermission` ADD FOREIGN KEY (`position_id`) REFERENCES `positions` (`id`);

ALTER TABLE `positionPermission` ADD FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`);

ALTER TABLE `positionPermission` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `userPermissions` ADD FOREIGN KEY (`people_id`) REFERENCES `people` (`id`);

ALTER TABLE `userPermissions` ADD FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`);

ALTER TABLE `departements` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `positions` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `maintenance_team` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `maintenance_team_member` ADD FOREIGN KEY (`team_id`) REFERENCES `maintenance_team` (`id`);

ALTER TABLE `maintenance_team_member` ADD FOREIGN KEY (`pic_id`) REFERENCES `people` (`id`);

ALTER TABLE `maintenance_team_member` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `maintenances` ADD FOREIGN KEY (`inspection_item_id`) REFERENCES `inspection_item` (`id`);

ALTER TABLE `maintenances` ADD FOREIGN KEY (`team_id`) REFERENCES `maintenance_team` (`id`);

ALTER TABLE `maintenances` ADD FOREIGN KEY (`responsible_id`) REFERENCES `people` (`id`);

ALTER TABLE `maintenances` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inquiries` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `item_request` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `item_request` ADD FOREIGN KEY (`inventory_id`) REFERENCES `inventories` (`id`);

ALTER TABLE `item_request` ADD FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`);

ALTER TABLE `item_request` ADD FOREIGN KEY (`purchase_request_id`) REFERENCES `purchase_request` (`id`);

ALTER TABLE `item_request` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inventory_movement` ADD FOREIGN KEY (`address_id`) REFERENCES `address` (`id`);

ALTER TABLE `inventory_movement` ADD FOREIGN KEY (`delivery_id`) REFERENCES `deliveries` (`id`);

ALTER TABLE `inventory_movement` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `deliveries` ADD FOREIGN KEY (`address_id`) REFERENCES `address` (`id`);

ALTER TABLE `deliveries` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `delivery_items` ADD FOREIGN KEY (`delivery_id`) REFERENCES `deliveries` (`id`);

ALTER TABLE `delivery_items` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `receives` ADD FOREIGN KEY (`from`) REFERENCES `contacts` (`id`);

ALTER TABLE `receives` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `receive_item` ADD FOREIGN KEY (`receive_id`) REFERENCES `receives` (`id`);

ALTER TABLE `receive_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `inventory_movement_item` ADD FOREIGN KEY (`movement_id`) REFERENCES `inventory_movement` (`id`);

ALTER TABLE `inventory_movement_item` ADD FOREIGN KEY (`inventory_id`) REFERENCES `inventories` (`id`);

ALTER TABLE `inventory_movement_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `payment_terms` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `purchase_request` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `canvassing` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `canvassing_item` ADD FOREIGN KEY (`canvassing_id`) REFERENCES `canvassing` (`id`);

ALTER TABLE `canvassing_item` ADD FOREIGN KEY (`item_request_id`) REFERENCES `item_request` (`id`);

ALTER TABLE `canvassing_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `canvassing_vendor` ADD FOREIGN KEY (`canvassing_item_id`) REFERENCES `canvassing_item` (`id`);

ALTER TABLE `canvassing_vendor` ADD FOREIGN KEY (`offer_item_id`) REFERENCES `offers_item_vendor` (`id`);

ALTER TABLE `canvassing_vendor` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `canvassing_vendor_tax` ADD FOREIGN KEY (`canvassing_vendor_id`) REFERENCES `canvassing_vendor` (`id`);

ALTER TABLE `canvassing_vendor_tax` ADD FOREIGN KEY (`tax_id`) REFERENCES `taxs` (`id`);

ALTER TABLE `canvassing_vendor_tax` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `purchase_order` ADD FOREIGN KEY (`vendor_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `purchase_order` ADD FOREIGN KEY (`delivery_address_id`) REFERENCES `address` (`id`);

ALTER TABLE `purchase_order` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `purchase_order_item` ADD FOREIGN KEY (`order_id`) REFERENCES `purchase_order` (`id`);

ALTER TABLE `purchase_order_item` ADD FOREIGN KEY (`vendor_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `purchase_order_item` ADD FOREIGN KEY (`canvassing_vendor_id`) REFERENCES `canvassing_vendor` (`id`);

ALTER TABLE `purchase_order_item` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `purchase_order_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `purchase_order_item_tax` ADD FOREIGN KEY (`purchase_order_item_id`) REFERENCES `purchase_order_item` (`id`);

ALTER TABLE `purchase_order_item_tax` ADD FOREIGN KEY (`tax_id`) REFERENCES `taxs` (`id`);

ALTER TABLE `purchase_order_item_tax` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`vendor_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`address_id`) REFERENCES `address` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`to`) REFERENCES `companies` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`to_address_id`) REFERENCES `address` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`recipient_bank`) REFERENCES `bank_accounts` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`payment_term_id`) REFERENCES `payment_terms` (`id`);

ALTER TABLE `bills` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `bill_item` ADD FOREIGN KEY (`bill_id`) REFERENCES `bills` (`id`);

ALTER TABLE `bill_item` ADD FOREIGN KEY (`po_item_id`) REFERENCES `purchase_order_item` (`id`);

ALTER TABLE `bill_item` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `bill_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `orders` ADD FOREIGN KEY (`customer_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `orders` ADD FOREIGN KEY (`delivery_address_id`) REFERENCES `address` (`id`);

ALTER TABLE `orders` ADD FOREIGN KEY (`billing_address_id`) REFERENCES `address` (`id`);

ALTER TABLE `orders` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `order_item` ADD FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`);

ALTER TABLE `order_item` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `order_item` ADD FOREIGN KEY (`pricelist_id`) REFERENCES `pricelists` (`id`);

ALTER TABLE `order_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `order_item_tax` ADD FOREIGN KEY (`tax_id`) REFERENCES `taxs` (`id`);

ALTER TABLE `order_item_tax` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`customer_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`billing_address_id`) REFERENCES `address` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`payment_term_id`) REFERENCES `payment_terms` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`recipient_bank`) REFERENCES `bank_accounts` (`id`);

ALTER TABLE `invoices` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `invoice_item` ADD FOREIGN KEY (`catalogue_id`) REFERENCES `catalogues` (`id`);

ALTER TABLE `invoice_item` ADD FOREIGN KEY (`pricelist_id`) REFERENCES `pricelists` (`id`);

ALTER TABLE `invoice_item` ADD FOREIGN KEY (`pricelist_varian_id`) REFERENCES `pricelist_variant` (`id`);

ALTER TABLE `invoice_item` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `invoice_tax` ADD FOREIGN KEY (`invoice_item_id`) REFERENCES `invoice_item` (`id`);
ALTER TABLE `invoice_tax` ADD FOREIGN KEY (`tax_id`) REFERENCES `taxes` (`id`);
ALTER TABLE `invoice_tax` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `payment` ADD FOREIGN KEY (`recipient_bank`) REFERENCES `bank_accounts` (`id`);

ALTER TABLE `payment` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `budgets` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `projects` ADD FOREIGN KEY (`person_responsible`) REFERENCES `people` (`id`);

ALTER TABLE `projects` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `contracts` ADD FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`);

ALTER TABLE `contracts` ADD FOREIGN KEY (`client_id`) REFERENCES `contacts` (`id`);

ALTER TABLE `contracts` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);

ALTER TABLE `recruitments` ADD FOREIGN KEY (`created_by`) REFERENCES `people` (`id`);
