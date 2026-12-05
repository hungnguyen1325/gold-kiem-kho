import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { IconCashbook, IconProducts, IconReports, IconStock, type BrandIconProps } from "../../../components/icons/BrandIcons";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import type { OverviewData } from "../actions/overview";

/** 4 thẻ số liệu của kỳ đang xem; chưa có số liệu thì hiện "—". */
export default function KpiCards({ kpis, rangeLabel }: { kpis: OverviewData["kpis"] | null; rangeLabel: string }) {
  const { t } = useTranslation();
  const show = (f: (k: OverviewData["kpis"]) => string) => (kpis ? f(kpis) : "—");
  const cards: { label: string; icon: ComponentType<BrandIconProps>; value: string; hint: string }[] = [
    { label: t("dashboard.kpi.revenue"), icon: IconReports, value: show((k) => `${fmtMoney(k.revenue)} đ`), hint: t("dashboard.kpi.revenueHint") },
    { label: t("dashboard.kpi.buy"), icon: IconCashbook, value: show((k) => `${fmtMoney(k.buyAmount)} đ`), hint: t("dashboard.kpi.buyHint") },
    { label: t("dashboard.kpi.invoices"), icon: IconStock, value: show((k) => fmtNumber(k.invoices)), hint: rangeLabel },
    { label: t("dashboard.kpi.items"), icon: IconProducts, value: show((k) => fmtNumber(k.itemsSold)), hint: t("dashboard.kpi.itemsHint") },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ label, icon: Icon, value, hint }) => (
        <div key={label} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ivory/70 ring-1 ring-line/60">
            <Icon size={30} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm text-stone-500">{label}</p>
            <p className="mt-0.5 truncate text-xl font-semibold text-ink">{value}</p>
            <p className="mt-0.5 truncate text-[11px] text-stone-400">{hint}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
