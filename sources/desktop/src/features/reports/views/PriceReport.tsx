import { useEffect, useMemo, useState } from "react";
import { Activity, BadgeDollarSign, CalendarClock, TrendingDown, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import ChartCard from "../../overview/components/ChartCard";
import EmptyChart from "../../overview/components/EmptyChart";
import LineChart, { type LineSeries } from "../../overview/components/LineChart";
import { fmtDay, fmtMoment, fmtPercent } from "../../overview/lib/format";
import { fetchPriceHistory, goldTypesApi } from "../../priceList/actions/goldTypes";
import type { GoldPrice, GoldType } from "../../priceList/lib/types";
import { fmtDateTime } from "../../products/lib/catalog";
import { selectBase } from "../../sales/components/ui";
import { fmtMoney } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

/** Lịch sử giá vàng: giá mua vào / bán ra của một tuổi vàng theo từng lần đổi giá. */
export default function PriceReport({ period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const typesState = useAsyncData<GoldType[]>([], () => goldTypesApi.list(), [refreshKey]);
  const types = typesState.data;
  const [typeId, setTypeId] = useState("");

  useEffect(() => {
    if (types.length === 0) return;
    setTypeId((current) =>
      current && types.some((g) => g.id === current) ? current : (types.find((g) => g.price)?.id ?? types[0].id),
    );
  }, [types]);

  const historyState = useAsyncData<GoldPrice[]>(
    [],
    () => (typeId ? fetchPriceHistory(typeId) : Promise.resolve([])),
    [typeId, refreshKey],
  );

  const points = useMemo(() => {
    const all = historyState.data
      .filter((p) => Math.max(p.retailBuyPrice, p.retailSellPrice) > 0)
      .slice()
      .sort((a, b) => Date.parse(a.effectiveAt) - Date.parse(b.effectiveAt));
    if (all.length === 0) return [];
    const from = period.from;
    const to = period.to;
    const inRange = all.filter((p) => {
      const day = p.effectiveAt.slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    });
    if (!from) return inRange;
    const before = all.filter((p) => p.effectiveAt.slice(0, 10) < from);
    return before.length > 0 ? [before[before.length - 1], ...inRange] : inRange;
  }, [historyState.data, period.from, period.to]);

  if (typesState.status !== "ready") {
    return <ReportStatus status={typesState.status} error={typesState.error} onRetry={typesState.reload} />;
  }
  if (historyState.status !== "ready") {
    return <ReportStatus status={historyState.status} error={historyState.error} onRetry={historyState.reload} />;
  }

  const type = types.find((g) => g.id === typeId) ?? null;
  const last = points.length > 0 ? points[points.length - 1] : null;
  const first = points.length > 0 ? points[0] : null;
  const change = first && last && first.retailSellPrice > 0 ? ((last.retailSellPrice - first.retailSellPrice) / first.retailSellPrice) * 100 : null;

  const columns: Column<GoldPrice>[] = [
    {
      key: "effectiveAt",
      header: t("reports.col.effectiveAt"),
      width: 170,
      render: (p) => <span className="font-medium text-ink tabular-nums">{fmtDateTime(p.effectiveAt)}</span>,
      sortValue: (p) => p.effectiveAt,
    },
    {
      key: "buy",
      header: t("reports.col.buyPrice"),
      align: "right",
      render: (p) => fmtMoney(p.retailBuyPrice),
      sortValue: (p) => p.retailBuyPrice,
    },
    {
      key: "sell",
      header: t("reports.col.sellPrice"),
      align: "right",
      render: (p) => <span className="font-semibold text-ink">{fmtMoney(p.retailSellPrice)}</span>,
      sortValue: (p) => p.retailSellPrice,
    },
    {
      key: "spread",
      header: t("reports.col.spread"),
      align: "right",
      render: (p) => fmtMoney(p.retailSellPrice - p.retailBuyPrice),
      sortValue: (p) => p.retailSellPrice - p.retailBuyPrice,
    },
    {
      key: "createdBy",
      header: t("reports.col.createdBy"),
      width: 150,
      render: (p) => <span className="text-stone-500">{p.createdBy ?? "—"}</span>,
    },
  ];

  const series: LineSeries[] = [
    { name: t("dashboard.chart.price.buy"), color: "#13294B" },
    { name: t("dashboard.chart.price.sell"), color: "#A87A1F" },
  ];

  const chartPoints = points.map((p) => ({
    label: fmtMoment(p.effectiveAt),
    tick: fmtDay(p.effectiveAt),
    values: [p.retailBuyPrice, p.retailSellPrice],
  }));

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-paper px-3.5 py-2.5">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-stone-500">{t("reports.price.type")}</span>
          <select
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            aria-label={t("reports.price.type")}
            className={`${selectBase} h-8! w-56`}
          >
            {types.map((g) => (
              <option key={g.id} value={g.id}>
                {g.code} · {g.name}
              </option>
            ))}
          </select>
        </label>
        {type?.price && (
          <span className="flex items-center gap-1.5 pb-1.5 text-[11px] text-stone-400">
            <CalendarClock size={13} />
            {t("reports.price.latest", { time: fmtDateTime(type.price.effectiveAt) })}
          </span>
        )}
        <span className="flex-1" />
        {points.length > 0 && (
          <span className="pb-1.5 text-[11px] text-stone-400">{t("reports.rows", { count: points.length })}</span>
        )}
      </div>

      <KpiTiles
        items={[
          {
            key: "buy",
            label: t("reports.kpi.priceBuy"),
            value: last ? `${fmtMoney(last.retailBuyPrice)} đ` : "—",
            icon: TrendingDown,
          },
          {
            key: "sell",
            label: t("reports.kpi.priceSell"),
            value: last ? `${fmtMoney(last.retailSellPrice)} đ` : "—",
            icon: TrendingUp,
            tone: "gold",
          },
          {
            key: "change",
            label: t("reports.kpi.priceChange"),
            value: change === null ? "—" : `${change >= 0 ? "+" : ""}${fmtPercent(change)}`,
            hint: t("reports.price.changeHint"),
            icon: change !== null && change < 0 ? TrendingDown : TrendingUp,
            tone: change === null ? "default" : change < 0 ? "negative" : "positive",
          },
          {
            key: "records",
            label: t("reports.kpi.priceRecords"),
            value: String(historyState.data.length),
            hint: t("reports.price.recordsHint"),
            icon: BadgeDollarSign,
          },
        ]}
      />

      <ChartCard title={t("reports.price.chart")} description={t("reports.price.chartDesc")}>
        {chartPoints.length === 0 ? (
          <EmptyChart icon={Activity} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <LineChart points={chartPoints} series={series} format={(n) => fmtMoney(n)} />
        )}
      </ChartCard>

      <TableCard title={t("reports.price.table")} subtitle={t("reports.rows", { count: points.length })} className="min-h-[360px] flex-1">
        <DataTable
          rows={points}
          columns={columns}
          rowKey={(p) => `${p.effectiveAt}-${p.retailBuyPrice}-${p.retailSellPrice}`}
          defaultSort={{ key: "effectiveAt", dir: "desc" }}
          empty={{
            icon: <Activity size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
