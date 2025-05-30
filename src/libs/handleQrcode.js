import QRCode from "qrcode";

export const HandleQrcode = (data) => {
  //   const qr = QRCode.toFileStream(res, data, {
  //     width: 300, // ukuran gambar (opsional)
  //     errorCorrectionLevel: "H", // koreksi error (opsional)
  //   });

  data = JSON.stringify(data);

  const qr = QRCode.toString(data, { type: "terminal" }, function (err, url) {
    if (err) throw err;
  });

  return qr;
};
