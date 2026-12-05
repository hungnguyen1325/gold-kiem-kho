import { useTranslation } from "react-i18next";
import { inputBase } from "../../sales/components/ui";
import { PERIODS, type Period, type PeriodKey } from "../lib/usePeriod";

const dateInput = `${inputBase} h-8! w-36 tabular-nums`;

/** Thanh chọn kỳ xem: hôm nay / 7 / 30 / 90 ngày / tất cả / từ ngày – đến ngày. */
export default function PeriodBar({ period }: { period: Period }) {
  const { t } = useTranslation();
  const label = (key: PeriodKey) =>
    key === "today"
      ? t("dashboard.period.today")
      : key === "all"
        ? t("dashboard.range.all")
        : key === "custom"
          ? t("dashboard.period.custom")
          : t("dashboard.range.days", { count: Number(key) });

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2">
      <span className="text-xs font-medium text-stone-500">{t("dashboard.period.label")}</span>
      <div className="flex flex-wrap items-center gap-0.5 rounded-md border border-line bg-white p-0.5">
        {PERIODS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={period.key === key}
            onClick={() => period.choose(key)}
            className={`h-7 rounded px-2 text-xs font-medium transition-colors ${period.key === key ? "bg-ink text-white" : "text-stone-500 hover:text-ink"}`}
          >
            {label(key)}
          </button>
        ))}
      </div>
      {period.key === "custom" && (
        <>
          <label className="flex items-center gap-1.5 text-xs text-stone-500">
            {t("dashboard.period.from")}
            <input type="date" value={period.custom.from} max={period.custom.to || undefined} onChange={(e) => period.setCustom({ from: e.target.value })} className={dateInput} />
          </label>
          <span className="text-stone-400">–</span>
          <label className="flex items-center gap-1.5 text-xs text-stone-500">
            {t("dashboard.period.to")}
            <input type="date" value={period.custom.to} min={period.custom.from || undefined} onChange={(e) => period.setCustom({ to: e.target.value })} className={dateInput} />
          </label>
        </>
      )}
      <span className="ml-auto text-[11px] text-stone-400">{t("dashboard.period.currentNote")}</span>
    </div>
  );
}
