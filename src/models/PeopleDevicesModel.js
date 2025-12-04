import { PrismaClient } from "@prisma/client";

const PeopleDevicesModel = new PrismaClient().people_devices;

export default PeopleDevicesModel;
