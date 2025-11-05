export const parseUrl = (url) => {
  if (!url) return { resource: "", action: "" };

  // 1️⃣ Hapus "/" di awal dan apapun setelah "/"
  const cleanUrl = url.replace(/^\/|\/.*$/g, "");
  // contoh hasil:
  // "/item-request-read/91a599..." -> "item-request-read"
  // "/brands-create" -> "brands-create"

  // 2️⃣ Pecah berdasarkan "-"
  const parts = cleanUrl.split("-");
  if (parts.length < 2) return { resource: cleanUrl, action: "" };

  // 3️⃣ Ambil kata terakhir sebagai action
  const action = parts.pop();
  const resource = parts.join("-");

  return { resource, action };
};
