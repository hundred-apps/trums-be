import { StatusInquiries } from "../helper/HelperInquiries";
import InquiriesModel from "../models/inventory_management/InquiriesModel";

export const StatisticInquiries = async (where) => {
  const inq = await InquiriesModel.findMany({
    where,
  });
  var total_canvassing = 0;
  var total_rab = 0;
  var total_penawaran = 0;

  for (const element of inq) {
    // const inqStatus = await StatusInquiries(element);

    if (element.status === "canvassing") {
      total_canvassing += 1;
    } else if (element.status === "rab") {
      total_rab += 1;
    } else if (element.status === "penawaran") {
      total_penawaran += 1;
    }
  }

  var result = {
    total_inquiries: inq.length,
    total_canvassing,
    total_rab,
    total_penawaran,
  };

  return result;
};
