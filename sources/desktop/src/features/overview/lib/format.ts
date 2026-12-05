const plain = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** Trục biểu đồ: 15.150.000 → "15,2 tr"; 1.250.000.000 → "1,3 tỷ". */
export function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${oneDecimal.format(n / 1_000_000_000)} tỷ`;
  if (abs >= 1_000_000) return `${oneDecimal.format(n / 1_000_000)} tr`;
  if (abs >= 1_000) return `${plain.format(n / 1_000)} ng`;
  return plain.format(n);
}

/** "05/12" */
export function fmtDay(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** "05/12/2026 14:05" */
export function fmtMoment(iso: string): string {
  const d = new Date(iso);
  return `${fmtDay(iso)}/${d.getFullYear()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export const fmtPercent = (n: number) => `${oneDecimal.format(n)}%`;
