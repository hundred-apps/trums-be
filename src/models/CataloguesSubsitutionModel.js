import { PrismaClient } from "@prisma/client";

const CataloguesSubtitution = new PrismaClient().catalogues_substitutions;

export default CataloguesSubtitution;
