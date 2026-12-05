import { PackageOpen } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AsyncData } from "../../reports/lib/useAsyncData";
import { fmtMoney, fmtNumber, fmtWeight } from "../../sales/lib/format";
import type { OverviewData } from "../actions/overview";
import ChartCard from "../components/ChartCard";
import ChartSlot from "../components/ChartSlot";
import DonutChart from "../components/DonutChart";

/** Màu các lát của biểu đồ tồn kho, theo thứ tự tuổi vàng nặng nhất trước. */
const SLICE_COLORS = ["#13294B", "#E2B04A", "#A87A1F", "#7C8B9E", "#C9A227", "#5B6B7F"];

/** Tồn kho hiện tại theo tuổi vàng (không theo kỳ). */
export default function StockSection({ state, stock, className }: { state: AsyncData<unknown>; stock: OverviewData["stock"] | null; className?: string }) {
  const { t } = useTranslation();
  const slices = (stock?.byGoldType ?? []).map((s, i) => ({ id: s.goldTypeId, label: s.code, value: s.goldWeight, color: SLICE_COLORS[i % SLICE_COLORS.length] }));

  return (
    <ChartCard className={className} title={t("dashboard.chart.stock.title")} description={`${t("dashboard.chart.stock.desc")} · ${t("dashboard.chart.stock.current")}`}>
      <ChartSlot state={state} empty={slices.length === 0 && { icon: PackageOpen, title: t("dashboard.chart.stock.empty"), description: t("dashboard.chart.stock.emptyDesc") }}>
        {stock && (
          <>
            <DonutChart slices={slices} total={stock.goldWeight} centerLabel={t("dashboard.unit.chi")} format={fmtWeight} />
            <p className="mt-3 border-t border-line pt-3 text-xs text-stone-500">
              {t("dashboard.chart.stock.summary", { items: fmtNumber(stock.items), weight: fmtWeight(stock.goldWeight), cost: fmtMoney(stock.capitalCost) })}
            </p>
            <p className="mt-1 text-xs text-stone-400">{t("dashboard.chart.stock.note")}</p>
          </>
        )}
      </ChartSlot>
    </ChartCard>
  );
}
