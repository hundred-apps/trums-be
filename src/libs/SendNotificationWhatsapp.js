import axios from "axios";
import { ServicesCanvassing } from "../services/scm/Canvassing";
import ApprovalPermissionPic from "../models/ApprovalPermissionPicModel";
import LoadEnv from "./LoadEnv";
import PeopleModel from "../models/PeopleModel";
import { RelationInventoryMovement } from "../helper/HelperInventoryMovement";
import PermissionModel from "../models/PermissionModel";
import InquiriesModel from "../models/inventory_management/InquiriesModel";
import InvoicesModel from "../models/finance_management/InvoicesModel";

var url = "https://wa.togu.co.id";

const phone = {
  agung: "6285183038602",
  pak_chairil: "6281218888797",
  pak_bimo: "6285729744121",
  pak_andrian: "6282119040648",
  sandy: "6281217333000",
  bu_nina: "6285117078792",
  bu_shientia: "6281517928516",
  bu_titi: "628989096681",
  pak_remond: "6283115559495",
  pak_vickry: "628567612112",
  trumecs: "6285176912338",
};

LoadEnv();
const ENV = process.env.NODE_ENV;

export const sendWhatsappNotification = async (category, data, status_before) => {
  let checker = [];
  if (category === "pending_approval") {
    const findPermission = await PermissionModel.findFirst({
      where: {
        slug: "canvassing-rab-checker",
      },
      include: {
        approval_permission_pic: {
          include: {
            pic: true,
          },
        },
      },
    });

    if (findPermission?.approval_permission_pic) {
      for (const element of findPermission.approval_permission_pic) {
        element.pic.phone = element.pic.phone.replace(/^\+/, "");

        if (element.pic.phone.startsWith("0")) {
          element.pic.phone = "62" + element.pic.phone.slice(1);
        }
        checker.push(element.pic.phone);
      }
    }
  }

  const findRequester = await PeopleModel.findUnique({
    where: {
      unique_id: data.requester,
    },
    select: {
      name: true,
      phone: true,
    },
  });

  if (findRequester?.phone) {
    findRequester.phone = findRequester.phone.replace(/^\+/, "");

    if (findRequester.phone.startsWith("0")) {
      findRequester.phone = "62" + findRequester.phone.slice(1);
    }
  }

  data.requester = findRequester;

  const message = await generateWhatsappMessage(category, data, false, status_before);

  let phone_number = [];
  let media = null;

  switch (category) {
    case "pending_approval_rab":
      phone_number = [phone.pak_andrian, phone.sandy];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783678311/CANVASSING_pieyxl.mp4";
      break;

    case "pending_approval":
      phone_number = [phone.pak_chairil, phone.sandy];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783925235/RAB_s1phrn.mp4";
      break;

    case "rab_done":
      phone_number = [phone.pak_bimo, phone.pak_andrian, phone.bu_nina, phone.bu_titi, phone.sandy];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783925235/RAB_s1phrn.mp4";
      break;

    case "rab_cancel":
      phone_number = [phone.pak_bimo, phone.pak_andrian, phone.sandy];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783925235/RAB_s1phrn.mp4";
      break;

    case "create_inquiry":
      phone_number = [phone.pak_chairil, phone.pak_andrian, phone.pak_bimo, phone.agung, phone.sandy, phone.trumecs];
      // phone_number = Object.values(phone);
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783925235/INQUIRY_tbfzw5.mp4";
      break;

    case "edit_inquiry":
      phone_number = [phone.pak_chairil, phone.pak_andrian, phone.pak_bimo, phone.agung, phone.sandy];
      // phone_number = Object.values(phone);
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783925235/INQUIRY_tbfzw5.mp4";

      break;

    case "create_canvassing":
      phone_number = [phone.pak_chairil, phone.pak_andrian, phone.pak_bimo, phone.sandy, phone.trumecs];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783678311/CANVASSING_pieyxl.mp4";
      break;

    case "edit_canvassing":
      phone_number = [phone.pak_chairil, phone.pak_andrian, phone.pak_bimo, phone.sandy];
      media = "https://res.cloudinary.com/sandwhy/video/upload/v1783678311/CANVASSING_pieyxl.mp4";
      break;

    case "upload_faktur":
      phone_number = [phone.sandy, phone.pak_remond]; // phone.pak_remond
      break;

    case "request_invoice":
      phone_number = [phone.sandy, phone.bu_shientia]; // phone.bu_shientia
      break;

    case "request_bill":
      phone_number = [phone.sandy, phone.bu_shientia]; // phone.bu_shientia
      break;

    case "create_do":
      phone_number = [phone.sandy, phone.pak_vickry]; // phone.pak_vickry
      break;

    default:
      return {
        status: false,
        message: "Unknown category",
      };
  }

  if (ENV === "development") {
    phone_number = [phone.sandy];
    url = "http://192.168.1.96:5678";
  }

  try {
    if (!message) {
      return {
        status: false,
      };
    }

    // Pesan 1: pesan utama (approval, dsb) - selalu terkirim ke phone_number
    const response = await axios.post(`${url}/webhook/9b214fd3-4023-43ca-8188-acbbb4bf90e9`, {
      phone_number,
      message,
      requester: data.requester,
      media,
    });

    let checkerResponse = null;

    // Pesan 2: khusus checker RAB, dikirim terpisah dengan teks berbeda
    if (category === "pending_approval") {
      checker.push(phone.bu_nina, phone.bu_titi, phone.sandy);
      let checkerPhoneNumber = checker;

      if (ENV === "development") {
        checkerPhoneNumber = [phone.sandy];
      }

      const checkerMessage = await generateWhatsappMessage(category, data, true, status_before);

      checkerResponse = await axios.post(`${url}/webhook/9b214fd3-4023-43ca-8188-acbbb4bf90e9`, {
        phone_number: checkerPhoneNumber,
        message: checkerMessage,
        requester: data.requester,
        media,
      });
    }

    return {
      status: true,
      response: response.data,
      checkerResponse: checkerResponse?.data || null,
    };
  } catch (error) {
    return {
      status: false,
      response: error.response?.data || error.message,
    };
  }
};

export const generateWhatsappMessage = async (category, data, isChecker = false, status_before) => {
  switch (category) {
    case "create_inquiry": {
      const items = data.item_request || [];
      const MAX_SHOW = 20;

      const itemNames =
        items
          .slice(0, MAX_SHOW)
          .map((item, index) => `${index + 1}. ${item.catalogue_name}`)
          .join("\n") || "-";

      const moreNote = items.length > MAX_SHOW ? `\n_+${items.length - MAX_SHOW} item lainnya_` : "";

      return `🎉 *Inquiry Baru*

*No Inquiry* : ${data.unique_code}
*Customer* : ${data.request_to?.name || "-"}
*PIC* : ${data.request_by?.name || "-"}
*Total Item* : ${items.length}
*Ditambahkan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

*Daftar Item* :
${itemNames}${moreNote}

Detail inquiry:
https://erp.trumecs.com/sales/inquiry/${data.unique_id}`;
    }

    case "edit_inquiry": {
      return `✏️ *Inquiry Diperbarui*

*No Inquiry* : ${data.unique_code}
*Customer* : ${data.request_to?.name || "-"}
*PIC* : ${data.request_by?.name || "-"}
*Diperbarui Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silakan lakukan pengecekan terhadap perubahan yang telah dilakukan melalui link berikut:
https://erp.trumecs.com/sales/inquiry/${data.unique_id}
`;
    }

    case "create_canvassing": {
      const items = data.items.map((item, index) => `${index + 1}. ${item.item_name} - ${item.vendor_name}`).join("\n");

      const queryItems = data.items.map((item) => `items=${encodeURIComponent(item.item_id)}`).join("&");

      return `📦 *Barang Ditambahkan ke Inquiry*

Beberapa barang telah ditambahkan ke inquiry berikut:

*No Inquiry* : ${data.source_document}
*Customer* : ${data?.source?.request_to?.name || "-"}
*PIC* : ${data?.source?.request_by?.name || "-"}
*Ditambahkan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

*Daftar Barang & Vendor:*
${items}

Silakan lakukan pengecekan detail inquiry melalui link berikut:
https://erp.trumecs.com/sales/canvassing/${data.unique_id}?${queryItems}`;
    }

    case "edit_canvassing": {
      return `✏️ *Canvassing Diperbarui*

*No Inquiry* : ${data.source_document}
*Customer* : ${data?.source?.request_to?.name || "-"}
*PIC* : ${data?.source?.request_by?.name || "-"}
*Diperbarui Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silakan lakukan pengecekan detail perubahan melalui link berikut:
https://erp.trumecs.com/sales/canvassing/${data.unique_id}
`;
    }

    case "pending_approval_rab": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      return `📌 *Permintaan Approval Canvassing*

*No Canvassing* : ${find.unique_code}
*Customer* : ${find.source?.request_to?.name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silahkan lakukan pengecekan dan approval melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}`;
    }

    case "pending_approval": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      // Pesan khusus buat checker RAB - beda teks, tanpa kata "approval"
      if (isChecker) {
        return `🔍 *Permintaan Checking RAB*

*No RAB* : ${find.unique_code}
*Customer* : ${find.source?.request_to?.name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Mohon bantuan untuk melakukan pengecekan RAB berikut :
https://erp.trumecs.com/sales/quotation/${find.unique_id}`;
      }

      return `📌 *Permintaan Approval RAB*

*No RAB* : ${find.unique_code}
*Customer* : ${find.source?.request_to?.name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silahkan lakukan pengecekan dan approval melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}`;
    }

    case "rab_done": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      return `🟢 *RAB Telah Disetujui*

RAB telah di-approve dan siap untuk diproses lebih lanjut:

*No RAB* : ${find.unique_code}
*Customer* : ${find.source?.request_to?.name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}
*Diapprove Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silakan lakukan pengecekan detail dan tindak lanjut melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}

Terima kasih.`;
    }

    case "rab_cancel": {
      const find = await new ServicesCanvassing({
        unique_id: data.unique_id,
      }).get();

      let status = "Tolak";

      if (data.status === "cancel" && status_before === "pending_approval") {
        status = "Tolak";
      } else if (data.status === "cancel" && status_before === "done") {
        status = "Batalkan";
      }

      return `❌ *RAB Di ${status}*

*No RAB* : ${find.unique_code}
*Customer* : ${find.source?.request_to?.name || "-"}
*PIC* : ${find.source?.request_by?.name || "-"}
*Di${status} Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})
*Alasan* : ${find.note || "-"}

Silakan lakukan pengecekan detail RAB melalui link berikut:
https://erp.trumecs.com/sales/quotation/${find.unique_id}

Terima kasih.`;
    }

    case "upload_faktur": {
      return `📄 *Permintaan Upload Faktur Pajak*

*No Invoice* : ${data.unique_code || "-"}
*Customer* : ${data.customer?.name || "-"}
*Total Invoice* : ${data.paid_amount || 0}
*Dibuat Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Mohon bantuan untuk melakukan upload faktur pajak atas invoice tersebut.

Silahkan lakukan pengecekan dan upload melalui link berikut:
https://erp.trumecs.com/finance-management/invoice/${data.unique_id}

`;
    }

    case "purchase_order": {
      return `📌 *Permintaan Approval Purchase Order*

    Terdapat Purchase Order yang memerlukan approval.

    *No PO* : ${data.unique_code}
    *Vendor* : ${data.vendor?.name || "-"}
    *PIC* : ${data.pic?.name || "-"}
    *Total* : ${data.total_price || "-"}
    *Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

    Silakan lakukan pengecekan melalui link berikut:
    https://erp.trumecs.com/purchase-order/${data.unique_id}

    Terima kasih.`;
    }

    case "request_invoice": {
      await RelationInventoryMovement(data);

      return `📄 *Permintaan Pembuatan Invoice*

*No Inquiry* : ${data.data_reference?.unique_code || "-"}
*Customer* : ${data.to_name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Mohon bantuan untuk melakukan pembuatan invoice atas transaksi tersebut.

Silahkan lakukan pengecekan dan proses pembuatan invoice melalui link berikut:
https://erp.trumecs.com/inventory-management/checkin/${data.unique_id}
`;
    }

    case "request_bill": {
      await RelationInventoryMovement(data);

      const findBill = await InvoicesModel.findFirst({
        where: {
          reference: "purchase_order",
          reference_id: data.data_reference?.reference_id,
        },
      });

      if (!findBill) {
        return false;
      }

      return `📄 *Permintaan Pembuatan Bill*

*No Inquiry* : ${data.data_reference?.unique_code || "-"}
*Customer* : ${data.to_name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Mohon bantuan untuk melakukan pembuatan tagihan atas transaksi tersebut.

Silahkan lakukan pengecekan dan proses pembuatan invoice melalui link berikut:
https://erp.trumecs.com/finance-management/bill/${findBill.unique_id}
`;
    }

    case "invoice": {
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
    }

    case "create_do": {
      const findInq = await InquiriesModel.findFirst({
        where: {
          reference: "so",
          reference_id: data.unique_id,
        },
      });

      return `📦 *Delivery Order Request*

No. SO : ${data.unique_code}
Vendor : ${data.vendor_name || "-"}
Pic : ${data.pic_name || "-"}
*Diajukan Oleh* : ${data.requester?.name || "-"} (https://wa.me/${data.requester?.phone || ""})

Silakan membuat Delivery Order melalui link berikut:
${ENV === "development" ? "http:192.168.1.245:8000" : "https://erp.trumecs.com"}/inventory-management/inqueiries/${findInq.unique_id}

Terima kasih.`;
    }

    default:
      return `📢 Ada notifikasi baru dari sistem.`;
  }
};
