import { useEffect, useState } from "react";

/** Kỳ xem của trang Tổng quan: các mốc nhanh và khoảng tự chọn. */
export type PeriodKey = "today" | "7" | "30" | "90" | "all" | "custom";
export const PERIODS: PeriodKey[] = ["today", "7", "30", "90", "all", "custom"];

export interface Period {
  key: PeriodKey;
  /** yyyy-mm-dd; null = từ đầu dữ liệu ("Tất cả"). */
  from: string | null;
  to: string;
  /** Ô "Từ" / "Đến" của khoảng tự chọn. */
  custom: { from: string; to: string };
  choose: (key: PeriodKey) => void;
  /** Sửa ô Từ / Đến: chuyển sang khoảng tự chọn. */
  setCustom: (patch: Partial<{ from: string; to: string }>) => void;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Lùi `days` ngày từ ngày yyyy-mm-dd. */
function minusDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return iso(new Date(y, m - 1, d - days));
}

/** Mốc đầu của kỳ nhanh (hôm nay / 7 / 30 / 90 ngày gồm cả hôm nay). */
const quickFrom = (key: PeriodKey, today: string) => minusDays(today, (key === "today" ? 1 : Number(key)) - 1);

/** Hôm nay (yyyy-mm-dd), tự đổi khi qua ngày mới lúc trang đang mở. */
function useToday(): string {
  const [today, setToday] = useState(() => iso(new Date()));
  useEffect(() => {
    const timer = window.setInterval(() => setToday(iso(new Date())), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}

export function usePeriod(): Period {
  const today = useToday();
  const [key, setKey] = useState<PeriodKey>("today");
  const [custom, setCustomState] = useState({ from: today, to: today });

  let from: string | null;
  let to = today;
  if (key === "all") from = null;
  else if (key === "custom") {
    // Ô trống = hôm nay; nhập ngược thì đảo lại.
    const a = custom.from || today;
    const b = custom.to || today;
    [from, to] = a <= b ? [a, b] : [b, a];
  } else from = quickFrom(key, today);

  return {
    key,
    from,
    to,
    custom,
    choose: (next) => {
      setKey(next);
      // Bấm "Tùy chọn" sau một mốc nhanh: hai ô bắt đầu từ đúng mốc đó.
      if (next !== "all" && next !== "custom") setCustomState({ from: quickFrom(next, today), to: today });
    },
    setCustom: (patch) => {
      setCustomState((c) => ({ ...c, ...patch }));
      setKey("custom");
    },
  };
}
