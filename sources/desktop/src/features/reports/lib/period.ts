/** Kỳ xem dùng chung cho các báo cáo: mốc nhanh hoặc khoảng tự chọn. */
export type PeriodKey = "today" | "7" | "30" | "90" | "all" | "custom";

export const PERIOD_KEYS: PeriodKey[] = ["today", "7", "30", "90", "all", "custom"];

export const DAY = 86_400_000;

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const addDays = (d: Date, days: number) => {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
};

export const parseIso = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
};

export interface Period {
  key: PeriodKey;
  /** yyyy-MM-dd gửi lên API; null = không giới hạn (kỳ "tất cả"). */
  from: string | null;
  to: string | null;
  start: Date | null;
  end: Date;
}

export function makePeriod(key: PeriodKey, customFrom: string, customTo: string): Period {
  const end = startOfDay(new Date());
  if (key === "all") return { key, from: null, to: null, start: null, end };
  if (key === "custom") {
    const a = customFrom ? parseIso(customFrom) : end;
    const b = customTo ? parseIso(customTo) : end;
    const start = startOfDay(a <= b ? a : b);
    const finish = startOfDay(a <= b ? b : a);
    return { key, from: isoDate(start), to: isoDate(finish), start, end: finish };
  }
  const days = key === "today" ? 1 : Number(key);
  const start = addDays(end, -(days - 1));
  return { key, from: isoDate(start), to: isoDate(end), start, end };
}

export const defaultCustomFrom = () => isoDate(addDays(startOfDay(new Date()), -29));
export const defaultCustomTo = () => isoDate(new Date());

/**
 * Các ngày có mặt trên trục thời gian. Kỳ ngắn (≤ 120 ngày) được điền đủ ngày
 * để biểu đồ không bị đứt; kỳ dài chỉ lấy những ngày có phát sinh.
 */
export function dayAxis(period: Period, dates: string[]): string[] {
  const unique = [...new Set(dates.filter(Boolean))].sort();
  if (unique.length === 0) return [];
  const from = period.from ?? unique[0];
  const to = period.to ?? unique[unique.length - 1];
  const count = Math.round((parseIso(to).getTime() - parseIso(from).getTime()) / DAY) + 1;
  if (!(count > 0) || count > 120) return unique;
  return Array.from({ length: count }, (_, i) => isoDate(addDays(parseIso(from), i)));
}

/** Số ngày từ một mốc ISO đến hôm nay (âm nếu mốc ở tương lai). */
export const daysSince = (iso: string, now = new Date()) =>
  Math.floor((startOfDay(now).getTime() - startOfDay(parseIso(iso.slice(0, 10))).getTime()) / DAY);

/** yyyy-MM-dd của một mốc ISO bất kỳ (createdAt). */
export const datePart = (iso: string) => iso.slice(0, 10);
