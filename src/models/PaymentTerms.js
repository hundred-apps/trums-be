import { PrismaClient } from "@prisma/client";

const PaymentTermsModel = new PrismaClient().payment_terms;

export default PaymentTermsModel;
