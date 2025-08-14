export const validateEntity = async (tx, table, id, entityName) => {
  if (!id) return null;

  const entity = await tx[table].findUnique({ where: { unique_id: id } });
  if (!entity) {
    throw new Error(`${entityName} with ID ${id} not found`);
  }
  return entity;
};
