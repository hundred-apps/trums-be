const CekUserAgent = (req) => {
  const userAgent = req.headers["user-agent"];

  if (!userAgent) {
    return false; // Jika tidak ada User-Agent, diasumsikan bukan dari browser
  }

  // Cek pola User-Agent yang umumnya digunakan browser
  const browserPatterns = [/Chrome/i, /Firefox/i, /Safari/i, /Edge/i, /Opera|OPR/i];

  return browserPatterns.some((pattern) => pattern.test(userAgent));
};

export default CekUserAgent;
