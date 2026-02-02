import { CatalogueExample } from "../services/Catalogues";
import { ServiceContact } from "../services/Contact";

export const HelperDeliveries = async (existingData) => {
  if (existingData.reference_to === "contact") {
    const find = await new ServiceContact({ unique_id: existingData.to }).get();
    if (find) existingData.to_data = find;
  } else if (existingData.reference_to === "catalogue") {
    const find = await new CatalogueExample({ unique_id: existingData.to }).get();
    if (find) existingData.to_data = find;
  }
};
