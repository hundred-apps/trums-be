import CanvassingModel from "../models/scm/CanvassingModel";

export const GetCanvassingInquiries = async (existingData) => {
  existingData.canvassing = null;
  const findCanvassing = await CanvassingModel.findFirst({
    where: { source_document: existingData.unique_code },
  });

  if (findCanvassing) existingData.canvassing = findCanvassing;
};
