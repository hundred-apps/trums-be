import { PrismaClient } from "@prisma/client";

const PeopleModel = new PrismaClient().people;

export default PeopleModel;
