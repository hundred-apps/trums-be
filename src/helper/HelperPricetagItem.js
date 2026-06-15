import CanvassingItemModel from "../models/scm/CanvassingItemModel";
import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";

export const getReferencePricetagItem = async (existingData) => {
  existingData.data_reference = null;

  if (existingData?.reference_id && existingData?.reference) {
    switch (existingData.reference) {
      case "canvassing_item":
        const findRef = await CanvassingItemModel.findUnique({
          where: { unique_id: existingData.reference_id },
          include: {
            canvassing_vendor: {
              include: {
                catalogue: true,
                vendor: true,
              },
            },
          },
        });

        if (findRef) existingData.data_reference = findRef;
        break;

      default:
        break;
    }
  }
};
