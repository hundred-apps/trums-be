export const validateEntity = async (tx, table, id, entityName) => {
  if (!id) throw new Error(`${entityName} ID is required`);

  const entity = await tx[table].findUnique({ where: { unique_id: id } });

  if (!entity || entity === null) {
    throw new Error(`${entityName} with ID ${id} not found`);
  }

  return entity;
};
