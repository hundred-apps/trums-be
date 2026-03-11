export const isValidUnixTimestamp = (ts) => {
  if (!ts || String(ts).length !== 10) return false;
  const str = String(Math.floor(ts));
  return str.length === 10 && !isNaN(ts) && ts > 0;
};
