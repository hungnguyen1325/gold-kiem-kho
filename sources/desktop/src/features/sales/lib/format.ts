const money = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const weight = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const plain = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const exact = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 });

/** 15150000 → "15.150.000" */
export const fmtMoney = (n: number) => money.format(Math.round(n));
/** 1.25 → "1,250" (chỉ) */
export const fmtWeight = (n: number) => weight.format(n);
export const fmtNumber = (n: number) => plain.format(n);
/** Tiền không làm tròn (tiền vốn = giá × trọng lượng): 5750000.125 → "5.750.000,125". */
export const fmtExact = (n: number) => exact.format(n);

/**
 * Reads what the cashier typed. Money: every non-digit is ignored ("15.150.000" → 15150000).
 * Weight: "," or "." is the decimal mark ("1,25" and "1.25" → 1.25).
 */
export function parseNumber(text: string, kind: "money" | "weight" | "int"): number {
  if (kind === "weight") {
    const n = Number.parseFloat(text.replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 1000) / 1000 : 0;
  }
  const n = Number.parseInt(text.replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}
