import { PrismaClient } from "@prisma/client";

const CommentsModel = new PrismaClient().comments;

export default CommentsModel;
