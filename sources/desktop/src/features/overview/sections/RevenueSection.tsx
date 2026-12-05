import { ReceiptText } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AsyncData } from "../../reports/lib/useAsyncData";
import { fmtMoney } from "../../sales/lib/format";
import type { OverviewData } from "../actions/overview";
import ChartCard from "../components/ChartCard";
import ChartSlot from "../components/ChartSlot";
import ColumnChart from "../components/ColumnChart";
import { fmtCompact } from "../lib/format";

const TITLE = { hour: "dashboard.chart.revenue.titleHour", day: "dashboard.chart.revenue.title", month: "dashboard.chart.revenue.titleMonth" } as const;

/** Doanh thu trong kỳ, server đã chia sẵn theo giờ / ngày / tháng. */
export default function RevenueSection({
  state,
  data,
  rangeLabel,
  className,
}: {
  state: AsyncData<unknown>;
  data: OverviewData | null;
  rangeLabel: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const buckets = (data?.revenue.buckets ?? []).map((b) => ({ label: b.label, value: b.value, hint: t("dashboard.chart.revenue.invoices", { count: b.invoices }) }));

  return (
    <ChartCard
      className={className}
      title={t(TITLE[data?.revenue.unit ?? "day"])}
      description={`${rangeLabel} · ${t("dashboard.settledOnly")}`}
      actions={
        data && buckets.length > 0 ? (
          <span className="text-xs font-medium text-stone-500">{t("dashboard.chart.revenue.total", { value: `${fmtMoney(data.kpis.revenue)} đ` })}</span>
        ) : undefined
      }
    >
      <ChartSlot state={state} empty={buckets.length === 0 && { icon: ReceiptText, title: t("dashboard.chart.revenue.empty"), description: t("dashboard.chart.revenue.emptyDesc") }}>
        <ColumnChart data={buckets} format={fmtCompact} seriesName={t("dashboard.chart.revenue.series")} />
      </ChartSlot>
    </ChartCard>
  );
}
