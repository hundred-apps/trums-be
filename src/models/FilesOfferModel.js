import { PrismaClient } from "@prisma/client";

const FilesOfferModel = new PrismaClient().files_offers;

export default FilesOfferModel;
