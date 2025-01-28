import { PrismaClient } from "@prisma/client";

const ProjectsModel = new PrismaClient().projects;

export default ProjectsModel;
