import { PrismaClient } from "@prisma/client";

const PaymentModel = new PrismaClient().payment;

export default PaymentModel;
