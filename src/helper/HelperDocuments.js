import { CatalogueExample } from "../services/Catalogues";
import { ServicesDocument } from "../services/Document";

export const CreateDocument = async (tx, reference, reference_id, created_by) => {
  let data = {
    reference,
    reference_id,
    created_by,
  };

  const createDocuments = await new ServicesDocument(data).upsert(tx);

  if (!createDocuments.success) throw new Error(`error create document ${createDocuments.success} `);

  if (createDocuments.create_catalogue) {
    const dataCatalogue = {
      name: createDocuments.message.unique_code,
      type: "document",
    };

    const createCatalogue = await new CatalogueExample(dataCatalogue).upsert(tx);
    if (!createCatalogue.success) throw new Error("error create document ", createCatalogue.message);
  }

  return true;
};
