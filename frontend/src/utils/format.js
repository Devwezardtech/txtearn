export const formatCount = (num) => {
  const n = Number(num) || 0;
  if (n < 1000) return String(n);
  if (n < 1000000) {
    const v = n / 1000;
    const s = v >= 100 ? Math.floor(v).toString() : (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return `${s}k`;
  }
  const v = n / 1000000;
  const s = v >= 100 ? Math.floor(v).toString() : (Math.floor(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
  return `${s}M`;
};
