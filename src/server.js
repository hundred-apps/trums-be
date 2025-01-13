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
LoadEnv();
const app = express();
const PORT = process.env.PORT || 8000;

//MIDDLEWARE
app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, "/public")));

//ROUTES
app.use("/api", CataloguesControllers);
app.use("/api", PurchaseOrderControllers);
app.use("/api", PeopleControllers);
app.use("/api", MenuControllers);
app.use("/api", PermissionControllers);
app.use("/api", PositionPermissionControllers);
app.use("/api", UserPermissionControllers);

//LISTENER
app.listen(PORT, "0.0.0.0", () => {
  console.log(`
    SERVER RUNNING TO PORT ${PORT}
    `);
});
