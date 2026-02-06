import { ServicesInquiries } from "../services/inventory_management/Inquiries";
import { ServicesItemRequest } from "../services/ItemRequest";

export const ReferenceMoveItem = async (existingData) => {
  if (existingData && existingData.reference === "inquiry") {
    const findInquiry = await new ServicesInquiries({ unique_id: existingData.reference_id }).get();

    if (findInquiry) {
      existingData.reference_data = findInquiry;
    }
  } else if (existingData && existingData.reference === "item_request") {
    const findItemRequest = await new ServicesItemRequest({ unique_id: existingData.reference_id }).get();

    if (findItemRequest) {
      existingData.reference_data = findItemRequest;
    }
  }

  return existingData;
};
