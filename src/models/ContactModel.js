import { PrismaClient } from "@prisma/client";

const ContactModel = new PrismaClient().contacts;

export default ContactModel;
