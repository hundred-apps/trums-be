import { CatalogueExample } from "../services/Catalogues";

export const HandleCatalogue = async (tx, data = {}) => {
  const catalogue = new CatalogueExample(data);
  const found = await catalogue.get();
  return found || (await catalogue.upsert(tx)).message;
};
