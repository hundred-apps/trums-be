import PriceTagModel from "../models/PricetagModel";
import PurchaseOrder from "../models/PurchaseOrderModel";
import CanvassingModel from "../models/scm/CanvassingModel";

export const GetCanvassingInquiries = async (existingData) => {
  existingData.canvassing = null;
  existingData.pricetag = [];
  existingData.purchase_order = [];

  const findCanvassing = await CanvassingModel.findFirst({
    where: { source_document: existingData.unique_code },
  });

  if (findCanvassing) {
    existingData.canvassing = findCanvassing;

    const findPricetag = await PriceTagModel.findMany({
      where: { reference: "canvassing", reference_id: findCanvassing.unique_id },
    });

    if (findPricetag.length > 0) {
      for (const element of findPricetag) {
        existingData.pricetag.push(element);

        if (element.to_id === null) continue;

        const findPurchaseOrder = await PurchaseOrder.findMany({
          where: { vendor_id: element.to_id },
        });

        if (findPurchaseOrder.length > 0) {
          for (const value of findPurchaseOrder) {
            existingData.purchase_order.push(value);
          }
        }
      }
    }
  }
};
