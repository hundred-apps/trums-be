import TableConfig from "../config/TableConfig";
import PriceTagItemModel from "../models/PriceTagItemModel";
import ps from "../models/PrismaModel";
import ReferenceTransactionAdjustmentModel from "../models/ReferenceTransactionAdjustmentModel";
import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";
import { FindRequestRab } from "./HelperCanvassing";
import { HelperGetFiles } from "./HelperFiles";
import { HelperRelationGetTrails } from "./HelperItemRequestTrail";
import { GetPaymentTerms } from "./HelperPaymentTerms";
import { GetRefTransaction } from "./HelperRefrenceTransaction";

const config = TableConfig["reference_transaction_adjustment"];

export const PricetagRelation = async (existingData) => {
  existingData.total_price = 0;
  if (existingData.pricetag_condition)
    existingData.pricetag_condition = await HelperPricetagCondition(existingData.pricetag_condition);

  const pricetagItems = await PriceTagItemModel.findMany({
    where: {
      tag_id: existingData.unique_id,
    },
    select: {
      price: true,
      quantity: true,
    },
  });

  const totalItemPrice = pricetagItems.reduce((acc, item) => {
    return acc + item.price * item.quantity;
  }, 0);

  existingData.total_price = totalItemPrice;

  if (existingData.pricetag_item && existingData.pricetag_item.length > 0) {
    for (const e of existingData.pricetag_item) {
      const findFiles = await HelperGetFiles("pricetag_item", e.unique_id);
      e.files = findFiles;

      if (e.catalogue) {
        const findFiles = await HelperGetFiles("catalogues", e.catalogue.unique_id);
        e.catalogue.files = findFiles;
      }

      await HelperRelationGetTrails(e);
    }
  }

  await HelperRefrencePricetag(existingData);
  await GetPaymentTerms(existingData, "offer");

  existingData.reference_transaction_adjustment = null;

  const findRefTransAdj = await ReferenceTransactionAdjustmentModel.findMany({
    where: {
      reference: "pricetag",
      reference_id: existingData.unique_id,
    },
    include: config.includes,
  });

  if (findRefTransAdj && findRefTransAdj.length > 0) {
    for (const item of findRefTransAdj) {
      await GetRefTransaction(item);
    }
    existingData.reference_transaction_adjustment = findRefTransAdj;
  }

  const findFiles = await HelperGetFiles("pricetag", existingData.unique_id);
  existingData.files = findFiles;
};

export const HelperPricetagCondition = async (conditions) => {
  if (!conditions) return conditions;

  // kalau array
  if (Array.isArray(conditions)) {
    await Promise.all(
      conditions.map(async (element, idx) => {
        if (element && typeof element === "object") {
          switch (element.variable_pricetag?.name) {
            case "contact":
              element.value_data = (await new ServiceContact({ unique_id: element.value }).get()) || null;
              break;

            case "location":
              element.value_data = (await new CatalogueExample({ unique_id: element.value }).get()) || null;
              break;

            default:
              element.value_data = element.value;
              break;
          }
        } else {
          // kalau string / number dsb, biarkan saja
          conditions[idx] = element;
        }
      }),
    );
    return conditions;
  }

  // kalau object
  if (typeof conditions === "object") {
    switch (conditions.variable_pricetag?.name) {
      case "contact":
        conditions.value_data = (await new ServiceContact({ unique_id: conditions.value }).get()) || null;
        break;

      case "location":
        conditions.value_data = (await new CatalogueExample({ unique_id: conditions.value }).get()) || null;
        break;

      default:
        conditions.value_data = conditions.value;
        break;
    }

    return conditions;
  }

  // kalau ternyata string langsung, return apa adanya
  return conditions;
};

export const HelperRefrencePricetag = async (existingData) => {
  if (existingData.reference) {
    existingData.reference_data = null;

    if (existingData.reference === "canvassing" && existingData.reference_id) {
      const findCanvassing = await ps.canvassing.findUnique({
        where: { unique_id: existingData.reference_id },
        include: {
          address: true,
        },
      });

      await FindRequestRab(findCanvassing);

      existingData.reference_data = findCanvassing || null;
    } else if (existingData.reference === "document" && existingData.reference_id) {
      const findDocument = await ps.files.findUnique({
        where: { unique_id: existingData.reference_id, reference: "pricetag" },
      });
      existingData.reference_data = findDocument || null;
    }
  }

  return existingData;
};
