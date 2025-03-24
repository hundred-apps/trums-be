import express from "express";
import { VerifyToken } from "../libs/jwt";
import { search } from "../libs/HandleSearch";

const SearchControllers = express.Router();

// SEARCH
SearchControllers.post(`/search`, VerifyToken(), async (req, res) => {
  try {
    const { result_token, body } = await req;
    const { table, keyword, column, sort, limit, offset } = req.body;
    const skip = (+offset - 1) * +limit;
    // const cekAction = result_token.user_permissions.some((e) => e.permission.slug === `read_${body.table}`);

    // if (!cekAction) {
    //   return res.status(403).json({
    //     success: false,
    //     message: "not permitted",
    //   });
    // }

    const HandleSearch = await search(table, keyword, column, sort, skip, +limit);

    if (!HandleSearch) {
      return res.status(500).json({
        success: false,
        message: "table not found",
      });
    }

    res.status(200).json({
      success: true,
      currentPage: +offset,
      total_page: Math.ceil(HandleSearch.total / +limit),
      total_data: HandleSearch.total,
      data: HandleSearch.result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});
export default SearchControllers;
