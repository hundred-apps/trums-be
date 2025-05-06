export const RelationPriceToOffer = async () => {
  if (existingData.reference === "offer") {
    const FindOffer = await new ServiceOffers({ unique_id: existingData.reference_id }).get();
    if (FindOffer) {
      existingData.offer = FindOffer;
    }
  }
};
