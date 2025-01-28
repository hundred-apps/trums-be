import express from "express";
import CekUserAgent from "../../libs/CekUserAgent";
import { GenerateMd5 } from "../../libs/HandleGenerate";
import { ServicesInventories } from "../../services/inventory_management/Inventories";
import InventoriesModel from "../../models/inventory_management/InventoriesModel";

const InventoriesControllers = express.Router();

// create
InventoriesControllers.post(`/inventories-create`, async (req, res) => {
  try {
    var data = await req.body;
    const { result_token } = await req;
    data = { ...data, created_by: result_token?.unique_id || "6e4de569e4c7e869ea3a9c9de128148a" };

    // Jika request datang dari browser, generate unique_id
    if (!data.unique_id) {
      const find = await InventoriesModel.findMany();

      // Hitung kode baru berdasarkan jumlah yang ditemukan + 1
      const nextCodeNumber = find.length + 1;

      // Gunakan padStart untuk menambahkan angka nol di depan jika diperlukan
      const uCode = `INVENTORY ${nextCodeNumber.toString().padStart(4, "0")}`;

      data = { ...data, unique_code: uCode };
      const generateId = await GenerateMd5(`${data.unique_code}`);
      data = { ...data, unique_id: generateId };
    }

    const inventory = new ServicesInventories(data);

    const upsert = await inventory.upsert();

    res.status(201).json({
      success: true,
      message: "berhasil",
      data: upsert.message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InventoriesControllers.get(`/inventories-read/:uid?`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const { page = 1, limit = 10 } = await req.query;
    const filter = await req.body;

    console.log(filter);

    const data = {
      unique_id: uid,
      page,
      limit,
      filter,
    };

    const inventories = new ServicesInventories(data);
    var result;

    if (uid) {
      const find = await inventories.get();

      if (!find) {
        res.status(404).json({
          success: false,
          message: "data tidak ditemukan",
        });
        return;
      }

      result = find;
    } else {
      const find = await inventories.getAll();
      result = find;
    }

    res.status(200).json({
      success: true,
      message: "berhasil",
      data: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// read
InventoriesControllers.get(`/search`, async (req, res) => {
  try {
    const { keyword, column, sort, limit, offset } = req.body;
    const skip = (offset - 1) * limit;
    var order;

    if (sort) {
      order = {
        [sort.column]: sort.order?.toLowerCase() ?? "desc",
      };
    }

    var searchConditions = {
      OR: [
        { unique_code: { contains: keyword } },
        { unit_name: { contains: keyword } },
        { unit: { name: { contains: keyword } } },
        { catalogue: { name: { contains: keyword } } },
        { location: { name: { contains: keyword } } },
      ],
    };

    if (column) {
      const dataColumn = {
        AND: column.map((item) => {
          const key = Object.keys(item)[0]; // Mendapatkan key secara manual
          return {
            [key]: {
              OR: item[key].map((subItem) => ({
                name: subItem.name,
              })),
            },
          };
        }),
      };

      console.log(JSON.stringify(dataColumn));

      searchConditions = { ...searchConditions, ...dataColumn };
    }

    const results = await InventoriesModel.findMany({
      where: searchConditions,
      orderBy: order,
      include: {
        catalogue: true,
        unit: true,
        location: true,
      },

      skip: +skip,
      take: +limit,
    });

    const total = await InventoriesModel.count({
      where: searchConditions,
    });

    res.status(200).json({
      success: true,
      currentPage: parseInt(offset),
      total_page: Math.ceil(total / limit),
      total_data: total,
      data: results,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// update
InventoriesControllers.put(`/inventories-update/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const data = await req.body;

    const update = await model.update({
      where: {
        unique_id: uid,
      },
      data: data,
    });

    res.status(200).json({
      success: true,
      message: "berhasil update",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// delete
InventoriesControllers.delete(`/inventories-delete/:uid`, async (req, res) => {
  try {
    const { uid } = await req.params;
    const inventories = new ServicesInventories({ unique_id: uid });

    const hapus = await inventories.delete();

    if (!hapus.success) {
      res.status(404).json({
        success: false,
        message: "data tidak ditemukan",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "berhasil delete",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default InventoriesControllers;
