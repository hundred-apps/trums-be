import { ServicesInquiries } from "../services/inventory_management/Inquiries";

export const ReferenceMoveItem = async (existingData) => {
  if (existingData && existingData.reference === "inquiry") {
    const findInquiry = await new ServicesInquiries({ unique_id: this.unique_id }).get();

    if (findInquiry) {
      existingData.reference_data = findInquiry;
    }
  }

  return existingData;
};
