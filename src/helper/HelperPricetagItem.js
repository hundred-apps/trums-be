import CanvassingVendorModel from "../models/scm/CanvassingVendorModel";

export const getReferencePricetagItem = async (existingData) => {
  existingData.data_reference = null;

  if (existingData.reference_id && existingData.reference) {
    switch (existingData.reference) {
      case "canvassing_vendor":
        const findRef = await CanvassingVendorModel.findUnique({ where: { unique_id: existingData.reference_id } });

        if (findRef) existingData.data_reference = findRef;
        break;

      default:
        break;
    }
  }
};
