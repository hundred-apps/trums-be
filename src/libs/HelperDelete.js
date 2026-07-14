import { DeleteFiles } from "./DeleteFiles";

export const HelperDelete = async (tx, table, data, include = []) => {
  var includeOptions = {};

  if (include && include.length > 0) {
    include.forEach((inc) => {
      includeOptions[inc] = true;
    });
  }

  const find = await tx[table].findUnique({
    where: {
      unique_id: data.unique_id,
    },
    include: { ...includeOptions },
  });

  if (!find) {
    throw new Error(`data ${table} ${data.unique_id} tidak ditemukan`);
  }

  const hapus = await tx[table].delete({
    where: {
      unique_id: find.unique_id,
    },
    include: { ...includeOptions },
  });

  if (table === "inventories") {
    let moveItem = [];

    for (const item of find.inventory_movement_item) {
      moveItem.push(item.movement_id);
    }

    if (moveItem.length > 0) {
      const deleteManyMoveItem = await tx.inventory_movement.deleteMany({
        where: {
          unique_id: {
            in: moveItem,
          },
        },
      });
    }
  }

  if (find?.files.length > 0) {
    for (const element of find.files) {
      await DeleteFiles(element.filename);
    }
  }

  //   throw new Error("stop");

  //   const DeleteFiles = await HelperDeleteFiles(table, find.unique_id);

  return {
    success: true,
    message: hapus,
  };
};
