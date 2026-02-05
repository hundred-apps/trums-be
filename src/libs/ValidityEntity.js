export const validateEntity = async (tx, table, value, entityName, column = "unique_id") => {
  if (!value) {
    throw new Error(`${entityName} ${column} is required`);
  }

  const entity = await tx[table].findFirst({
    where: {
      [column]: value,
    },
  });

  if (!entity) {
    throw new Error(`${entityName} with ${column} ${value} not found`);
  }

  return entity;
};
