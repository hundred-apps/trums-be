import axios from "axios";
import { ServicesCanvassing } from "../services/scm/Canvassing";
import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";

export const sendWhatsappNotification = async (category, data) => {
  const message = await generateWhatsappMessage(category, data);

  let permission_name;
  let phone_number = [];

  switch (category) {
    case "pending_approval":
      permission_name = "canvassing approve";
      phone_number = ["6281218888797"];
      break;

    case "rab_done":
      permission_name = "canvassing approve";
      phone_number = ["6285729744121", "6282119040648"];
      break;

    case "purchase_order":
      permission_name = "purchase order approve";
      phone_number = ["6281217333000"];
      break;

    default:
      return {
        status: false,
        message: "Unknown category",
      };
  }

  const results = [];

  for (const phone of phone_number) {
    try {
      const response = await axios.post("https://wa.togu.co.id/webhook/b7df501a-1590-4543-aecb-6ce1994f77d4", {
        phone_number: phone,
        message,
      });

      results.push({
        phone,
        status: true,
        response: response.data,
      });
    } catch (error) {
      results.push({
        phone,
        status: false,
        response: error.response?.data || error.message,
      });
    }
  }

  return {
    status: results.some((r) => r.status),
    results,
  };
};

export const generateWhatsappMessage = async (category, data) => {
  switch (category) {
    case "pending_approval": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      const address = [find.address?.street, find.address?.village, find.address?.regency, find.address?.province]
        .filter(Boolean)
        .join(", ");

      return `📌 *Approval RAB*

*No Document* : ${find.unique_code}
*Customer* : ${find.address?.contact_name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}

Silahkan lakukan pengecekan dan approval melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}`;
    }

    case "rab_done": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      const address = [find.address?.street, find.address?.village, find.address?.regency, find.address?.province]
        .filter(Boolean)
        .join(", ");

      return `🟢 *RAB Telah Disetujui*

RAB telah di-approve dan siap untuk diproses lebih lanjut:

*No Document* : ${find.unique_code}
*Customer* : ${find.address?.contact_name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}

Silakan lakukan pengecekan detail dan tindak lanjut melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}

Terima kasih.`;
    }

    case "purchase_order":
      return `📌 *Approval Purchase Order*

Terdapat Purchase Order yang memerlukan approval.

*No PO* : ${data.unique_code}
*Vendor* : ${data.vendor?.name || "-"}
*PIC* : ${data.pic?.name || "-"}
*Total* : ${data.total_price || "-"}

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
