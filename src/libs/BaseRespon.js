export const BaseResponse = async (
  res,
  code = 200,
  token = {},
  result = null,
  message = "berhasil",
  success = true,
  extra = {}, // objek opsional berisi data tambahan
) => {
  const response = {
<<<<<<< HEAD
=======
    test: "development",
>>>>>>> development
    success,
    message,
    privilege: token.user_permissions ?? [],
    data: result ?? null,
    // notification: true,
    ...extra, // tambahkan semua key dari extra di sini
  };

  if (result !== null && result !== undefined && response.data) {
    response.data = result;
  }

  return res.status(code).json(response);
};
