import type { LucideIcon } from "lucide-react";

export interface Kpi {
  key: string;
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "gold" | "positive" | "negative";
}

const TONE: Record<NonNullable<Kpi["tone"]>, string> = {
  default: "bg-ivory text-stone-500 ring-line/60",
  gold: "bg-gold/15 text-gold-deep ring-gold/30",
  positive: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  negative: "bg-rose-50 text-rose-700 ring-rose-200",
};

/** Bốn thẻ số liệu đầu trang báo cáo. */
export default function KpiTiles({ items }: { items: Kpi[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {items.map(({ key, label, value, hint, icon: Icon, tone = "default" }) => (
        <div key={key} className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-paper px-3.5 py-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-lg ring-1 ${TONE[tone]}`}>
            <Icon size={19} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold tracking-[0.06em] text-stone-500 uppercase">{label}</p>
            <p className="mt-0.5 truncate text-lg leading-tight font-semibold text-ink tabular-nums">{value}</p>
            {hint && <p className="mt-0.5 truncate text-[11px] text-stone-400">{hint}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
