import { useMemo } from "react";
import { Boxes, Clock, Coins, Hourglass } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TranslationKeys } from "../../../libs/i18n";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import ChartCard from "../../overview/components/ChartCard";
import ColumnChart from "../../overview/components/ColumnChart";
import EmptyChart from "../../overview/components/EmptyChart";
import { productsApi } from "../../products/actions/catalog";
import type { Product } from "../../products/lib/types";
import { fmtExact, fmtNumber, fmtWeight } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import { daysSince } from "../lib/period";
import type { LiveReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  id: string;
  label: string;
  items: number;
  goldWeight: number;
  capital: number;
  share: number;
}

const BUCKETS: { id: string; label: TranslationKeys; max: number }[] = [
  { id: "0-30", label: "reports.aging.bucket.0", max: 30 },
  { id: "31-60", label: "reports.aging.bucket.1", max: 60 },
  { id: "61-90", label: "reports.aging.bucket.2", max: 90 },
  { id: "90+", label: "reports.aging.bucket.3", max: Number.POSITIVE_INFINITY },
];

const itemCost = (p: Product) =>
  p.capitalCost > 0 ? p.capitalCost : p.purchasePrice + p.costLaborFee + p.costStoneFee;

/** Tuổi hàng tồn: hàng nằm kho càng lâu càng đáng chú ý. */
export default function AgingReport({ branchId, refreshKey }: LiveReportProps) {
  const { t } = useTranslation();
  const state = useAsyncData<Product[]>([], () => productsApi.list({ branchId, status: "IN_STOCK" }), [branchId, refreshKey]);
  const products = state.data;

  const summary = useMemo(() => {
    const rows: Row[] = BUCKETS.map((b) => ({
      id: b.id,
      label: t(b.label),
      items: 0,
      goldWeight: 0,
      capital: 0,
      share: 0,
    }));
    let oldest = 0;
    let ageSum = 0;
    let over90 = 0;
    for (const p of products) {
      const age = Math.max(0, daysSince(p.createdAt));
      oldest = Math.max(oldest, age);
      ageSum += age;
      const index = BUCKETS.findIndex((b) => age <= b.max);
      const row = rows[index < 0 ? rows.length - 1 : index];
      row.items += 1;
      row.goldWeight += p.goldWeight;
      row.capital += itemCost(p);
      if (age > 90) over90 += itemCost(p);
    }
    const totalWeight = rows.reduce((s, r) => s + r.goldWeight, 0);
    for (const row of rows) row.share = totalWeight > 0 ? (row.goldWeight / totalWeight) * 100 : 0;
    return {
      rows,
      oldest,
      avgAge: products.length > 0 ? ageSum / products.length : 0,
      over90,
      items: products.length,
      goldWeight: totalWeight,
      capital: rows.reduce((s, r) => s + r.capital, 0),
    };
  }, [products, t]);

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "label",
      header: t("reports.col.age"),
      render: (r) => <span className="font-medium text-ink">{r.label}</span>,
    },
    {
      key: "items",
      header: t("reports.col.items"),
      width: 120,
      align: "right",
      render: (r) => fmtNumber(r.items),
      sortValue: (r) => r.items,
    },
    {
      key: "goldWeight",
      header: t("reports.col.weight"),
      width: 140,
      align: "right",
      render: (r) => <span className="font-semibold text-gold-deep">{fmtWeight(r.goldWeight)}</span>,
      sortValue: (r) => r.goldWeight,
    },
    {
      key: "capital",
      header: t("reports.col.capital"),
      align: "right",
      render: (r) => fmtExact(r.capital),
      sortValue: (r) => r.capital,
    },
    {
      key: "share",
      header: t("reports.col.share"),
      width: 150,
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-2">
          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ivory">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, r.share)}%` }} />
          </span>
          <span className="w-12 text-right text-[11px] text-stone-500 tabular-nums">{r.share.toFixed(1)}%</span>
        </div>
      ),
      sortValue: (r) => r.share,
    },
  ];

  const chartData = summary.rows.map((r) => ({
    label: r.label,
    value: r.goldWeight,
    hint: t("reports.aging.chartHint", { count: r.items }),
  }));

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "items",
            label: t("reports.kpi.items"),
            value: fmtNumber(summary.items),
            hint: t("reports.inventory.kpi.itemsHint", { count: BUCKETS.length }),
            icon: Boxes,
            tone: "gold",
          },
          {
            key: "oldest",
            label: t("reports.kpi.oldest"),
            value: t("reports.aging.days", { count: summary.oldest }),
            hint: t("reports.aging.kpi.oldestHint"),
            icon: Hourglass,
          },
          {
            key: "avg",
            label: t("reports.kpi.avgAge"),
            value: t("reports.aging.days", { count: Math.round(summary.avgAge) }),
            icon: Clock,
          },
          {
            key: "over90",
            label: t("reports.kpi.over90"),
            value: `${fmtExact(summary.over90)} đ`,
            hint: t("reports.aging.kpi.over90Hint"),
            icon: Coins,
            tone: summary.over90 > 0 ? "negative" : "positive",
          },
        ]}
      />

      <ChartCard title={t("reports.aging.chart")} description={t("reports.aging.chartDesc")}>
        {summary.items === 0 ? (
          <EmptyChart icon={Hourglass} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <ColumnChart data={chartData} format={fmtWeight} seriesName={t("reports.col.weight")} />
        )}
      </ChartCard>

      <TableCard title={t("reports.aging.table")} subtitle={t("reports.rows", { count: summary.rows.length })} className="min-h-[320px] flex-1">
        <DataTable
          rows={summary.rows}
          columns={columns}
          rowKey={(r) => r.id}
          footer={{
            label: t("reports.total"),
            values: {
              items: fmtNumber(summary.items),
              goldWeight: fmtWeight(summary.goldWeight),
              capital: fmtExact(summary.capital),
              share: "100%",
            },
          }}
          empty={{
            icon: <Hourglass size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
