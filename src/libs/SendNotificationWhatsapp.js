import axios from "axios";
import { ServicesCanvassing } from "../services/scm/Canvassing";
import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";

export const sendWhatsappNotification = async (category, data, phone_number) => {
  const message = await generateWhatsappMessage(category, data);
  var permission_name;

  switch (category) {
    case "rab":
      permission_name = "canvassing approve";
      break;

    default:
      break;
  }

  const findPic = await ApprovalPermissionPic.findMany({
    where: {
      permission: {
        permission_name: permission_name,
      },
    },
    include: {
      pic: true,
    },
  });

  const pic = [...new Set(findPic.map((item) => item.pic?.phone).filter(Boolean))];

  try {
    const response = await axios.post("http://192.168.1.96:5678/webhook-test/b7df501a-1590-4543-aecb-6ce1994f77d4", {
      phone_number: phone_number,
      message: message.message,
    });

    return {
      status: true,
      message: response.data,
    };
  } catch (error) {
    // console.error("Failed Send WA:", error.response?.data || error.message);
    return {
      status: false,
      message: error.message,
    };
  }
};

export const generateWhatsappMessage = async (category, data) => {
  switch (category) {
    case "rab":
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      const address = [find.address?.street, find.address?.village, find.address?.regency, find.address?.province]
        .filter(Boolean)
        .join(", ");

      return `📌 *Approval Canvassing*

Terdapat canvassing yang memerlukan approval.

*No Document*  
${find.unique_code}

*Customer*  
${find.address?.contact_name || "-"}

*PIC*  
${find.source?.request_by?.name || "-"}

*Dikirim ke*  
${address || "-"}

Silakan lakukan pengecekan dan approval melalui link berikut:

https://erp.trumecs.com/sales/quotation/${find.unique_id}

Terima kasih.`;

    case "purchase_order":
      return `📌 *Approval Purchase Order*

Halo ${data.approver_name || "Team"},

Terdapat Purchase Order yang memerlukan approval.

No PO      : ${data.unique_code}
Vendor     : ${data.vendor?.name || "-"}
PIC        : ${data.created_by?.name || "-"}
Total      : ${data.total || "-"}

Silakan lakukan pengecekan melalui link berikut:

https://erp.trumecs.com/purchase-order/${data.unique_id}

Terima kasih.`;

    case "invoice":
      return `📌 *Invoice Notification*

Halo ${data.approver_name || "Team"},

Invoice baru telah dibuat.

No Invoice : ${data.unique_code}
Customer   : ${data.customer?.name || "-"}
Total      : ${data.total || "-"}
Due Date   : ${data.due_date || "-"}

Detail invoice dapat dilihat melalui link berikut:

https://erp.trumecs.com/invoice/${data.unique_id}

Terima kasih.`;

    default:
      return `📢 Ada notifikasi baru dari sistem.`;
  }
};
