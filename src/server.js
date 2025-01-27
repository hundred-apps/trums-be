import express from "express";
import cors from "cors";
import path from "path";
import LoadEnv from "./libs/LoadEnv";
import CataloguesControllers from "./controllers/CataloguesControllers";
import PurchaseOrderControllers from "./controllers/PurchaseOrderControllers";
import PeopleControllers from "./controllers/PeopleControllers";
import MenuControllers from "./controllers/MenuControllers";
import PermissionControllers from "./controllers/PermissionControllers";
import UserPermissionControllers from "./controllers/UserPermissionControllers";
import PositionPermissionControllers from "./controllers/PositionPermission";
import DepartementsControllers from "./controllers/DepartementsControllers";
import PositionControllers from "./controllers/PositionControllers";
import RecruitmentsControllers from "./controllers/RecruitmentsControllers";
import InventoriesControllers from "./controllers/inventories_management/InventoriesControllers";
import InquiriesControllers from "./controllers/inventories_management/InquiriesControllers";
import InventoryMovementControllers from "./controllers/inventories_management/InventoryMovementControllers";
import InventoryMovementItemControllers from "./controllers/inventories_management/InventoryMovementItemControllers";
import InspectionControllers from "./controllers/maintenance_management/InspectionControllers";
import InspectionItemControllers from "./controllers/maintenance_management/InspectionItemControllers";
import MaintenancesControllers from "./controllers/maintenance_management/MaintenancesControllers";
import MaintenancesTeamControllers from "./controllers/maintenance_management/MaintenancesTeamControllers";
import MaintenancesTeamMemberControllers from "./controllers/maintenance_management/MaintenancesTeamMemberControllers";
import ContactControllers from "./controllers/ContactControllers";
import UnitsControllers from "./controllers/UnitsControllers";
import PurchaseRequestControllers from "./controllers/scm/PurchaseRequestControllers";
import ItemRequestControllers from "./controllers/ItemRequestControllers";
import FilesControllers from "./controllers/FilesControllers";
import BrandControllers from "./controllers/BrandsControllers";
import AddressControllers from "./controllers/AddressControllers";
import TaxsControllers from "./controllers/TaxsControllers";
import TaxItemControllers from "./controllers/TaxItemControllers";
import CompaniesControllers from "./controllers/CompaniesControllers";
import OffersControllers from "./controllers/OffersControllers";
import OfferItemVendorControllers from "./controllers/OfferItemVendorControllers";
import BanksControllers from "./controllers/BanksControllers";
import BanksAccountsControllers from "./controllers/BankAccountsControllers";
import PaymentTermsControllers from "./controllers/PaymentTermsControllers";
import BillsControllers from "./controllers/finance_management/BillsControllers";
import BillItemControllers from "./controllers/finance_management/BillItemControllers";
import InvoiceControllers from "./controllers/finance_management/InvoiceControllers";
import InvoiceItemControllers from "./controllers/finance_management/InvoiceItemControllers";
import InvoiceTaxControllers from "./controllers/finance_management/InvoiceTaxControllers";
import PaymentControllers from "./controllers/finance_management/PaymentControllers";
import BudgetControllers from "./controllers/finance_management/BudgetsControllers";

LoadEnv();
const app = express();
const PORT = process.env.PORT || 8000;

//MIDDLEWARE
app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "../public")));

//ROUTES
app.use("/api", CataloguesControllers);
app.use("/api", PurchaseOrderControllers);
app.use("/api", PeopleControllers);
app.use("/api", MenuControllers);
app.use("/api", PermissionControllers);
app.use("/api", PositionPermissionControllers);
app.use("/api", UserPermissionControllers);
app.use("/api", DepartementsControllers);
app.use("/api", PositionControllers);
app.use("/api", RecruitmentsControllers);
app.use("/api", InventoriesControllers);
app.use("/api", InquiriesControllers);
app.use("/api", InventoryMovementControllers);
app.use("/api", InventoryMovementItemControllers);
app.use("/api", InspectionControllers);
app.use("/api", InspectionItemControllers);
app.use("/api", MaintenancesControllers);
app.use("/api", MaintenancesTeamControllers);
app.use("/api", MaintenancesTeamMemberControllers);
app.use("/api", ContactControllers);
app.use("/api", UnitsControllers);
app.use("/api", PurchaseRequestControllers);
app.use("/api", ItemRequestControllers);
app.use("/api", FilesControllers);
app.use("/api", BrandControllers);
app.use("/api", AddressControllers);
app.use("/api", TaxsControllers);
app.use("/api", TaxItemControllers);
app.use("/api", CompaniesControllers);
app.use("/api", OffersControllers);
app.use("/api", OfferItemVendorControllers);
app.use("/api", BanksControllers);
app.use("/api", BanksAccountsControllers);
app.use("/api", PaymentTermsControllers);
app.use("/api", BillsControllers);
app.use("/api", BillItemControllers);
app.use("/api", InvoiceControllers);
app.use("/api", InvoiceItemControllers);
app.use("/api", InvoiceTaxControllers);
app.use("/api", PaymentControllers);
app.use("/api", BudgetControllers);

//LISTENER
app.listen(PORT, "0.0.0.0", () => {
  console.log(`
    SERVER RUNNING TO PORT ${PORT}
    `);
});

export default app;
