export const BaseResponse = async (
  res,
  code = 200,
  token = {},
  result = null,
  message = "berhasil",
  success = true,
  extra = {} // objek opsional berisi data tambahan
) => {
  const response = {
    success,
    message,
    privilege: token.user_permissions ?? null,
    data: result ?? null,
    ...extra, // tambahkan semua key dari extra di sini
  };

  if (result !== null && result !== undefined && response.data) {
    response.data = result;
  }

  return res.status(code).json(response);
};
