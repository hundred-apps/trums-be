import { PrismaClient } from "@prisma/client";

const AddressModel = new PrismaClient().address;

export default AddressModel;
