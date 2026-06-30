import AdjustmentsTransactionModel from "../models/AdjustmentsTransactionModel";
import CataloguesModel from "../models/CataloguesModel";

export const findReferenceAccountMapping = async (existingData) => {
  existingData.reference_data = null;

  if (existingData.reference) {
    if (existingData.reference === "catalogues") {
      const findCatalogues = await CataloguesModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
        include: {
          brand: {
            select: {
              name: true,
            },
          },
        },
      });
      existingData.reference_data = await findCatalogues;
    } else if (existingData.reference === "adjustments_transaction") {
      const findAdjustmentTransaction = await AdjustmentsTransactionModel.findUnique({
        where: {
          unique_id: existingData.reference_id,
        },
      });

      existingData.reference_data = await findAdjustmentTransaction;
    }
  }
};
