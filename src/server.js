import express from "express";
import cors from "cors";
import path from "path";
import LoadEnv from "./libs/LoadEnv";
import CataloguesControllers from "./controllers/CataloguesControllers";
import PeopleControllers from "./controllers/PeopleControllers";
import InventoriesControllers from "./controllers/inventories_management/InventoriesControllers";
import InventoryMovementControllers from "./controllers/inventories_management/InventoryMovementControllers";
import InventoryMovementItemControllers from "./controllers/inventories_management/InventoryMovementItemControllers";
import FilesInventoryControllers from "./controllers/inventories_management/FilesInventorControllers";
import SearchControllers from "./controllers/SearchControllers";
import FilesInventoryMovementControllers from "./controllers/inventories_management/FilesInventoryMovementControllers";

LoadEnv();
export const app = express();
const PORT = process.env.PORT || 8000;

//MIDDLEWARE
app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "../public")));

//ROUTES
app.use("/api", CataloguesControllers);
app.use("/api", PeopleControllers);
app.use("/api", InventoriesControllers);
app.use("/api", FilesInventoryControllers);
app.use("/api", InventoryMovementControllers);
app.use("/api", InventoryMovementItemControllers);
app.use("/api", FilesInventoryMovementControllers);
app.use("/api", SearchControllers);

//LISTENER
export const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`SERVER RUNNING TO PORT ${PORT}`);
});
