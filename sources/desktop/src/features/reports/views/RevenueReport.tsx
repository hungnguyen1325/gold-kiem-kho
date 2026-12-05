import { useMemo } from "react";
import { PackagePlus, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import { useAssistantPanel } from "../../assistant/lib/AssistantPanelProvider";
import { useBranch } from "../../branches/lib/BranchProvider";
import ChartCard from "../../overview/components/ChartCard";
import ColumnChart from "../../overview/components/ColumnChart";
import EmptyChart from "../../overview/components/EmptyChart";
import { fmtCompact, fmtDay } from "../../overview/lib/format";
import { fmtDate } from "../../products/lib/catalog";
import { fetchInvoices } from "../../sales/actions/sales";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import { dayAxis } from "../lib/period";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  date: string;
  invoices: number;
  items: number;
  revenue: number;
  buy: number;
  net: number;
}

/** Doanh thu bán hàng: tiền bán, tiền thu mua lại và chênh lệch theo từng ngày. */
export default function RevenueReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const { ask } = useAssistantPanel();
  const { selected } = useBranch();
  const state = useAsyncData(
    [] as Awaited<ReturnType<typeof fetchInvoices>>,
    () => fetchInvoices({ branchId, from: period.from, to: period.to }),
    [branchId, period.from, period.to, refreshKey],
  );
  const invoices = state.data;

  const rows = useMemo(() => {
    const axis = dayAxis(period, invoices.map((i) => i.invoiceDate));
    const map = new Map<string, Row>(
      axis.map((date) => [date, { date, invoices: 0, items: 0, revenue: 0, buy: 0, net: 0 }]),
    );
    for (const inv of invoices) {
      const row = map.get(inv.invoiceDate);
      if (!row) continue;
      row.invoices += 1;
      row.items += inv.sellCount;
      row.revenue += inv.sellAmount;
      row.buy += inv.buyAmount;
    }
    for (const row of map.values()) row.net = row.revenue - row.buy;
    return axis.map((date) => map.get(date)!);
  }, [invoices, period]);

  const total = useMemo(
    () => ({
      invoices: rows.reduce((s, r) => s + r.invoices, 0),
      items: rows.reduce((s, r) => s + r.items, 0),
      revenue: rows.reduce((s, r) => s + r.revenue, 0),
      buy: rows.reduce((s, r) => s + r.buy, 0),
      net: rows.reduce((s, r) => s + r.net, 0),
    }),
    [rows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: t("reports.col.date"),
      width: 130,
      render: (r) => <span className="font-medium text-ink">{fmtDate(r.date)}</span>,
      sortValue: (r) => r.date,
    },
    {
      key: "invoices",
      header: t("reports.col.invoices"),
      width: 100,
      align: "right",
      render: (r) => fmtNumber(r.invoices),
      sortValue: (r) => r.invoices,
    },
    {
      key: "items",
      header: t("reports.col.soldItems"),
      width: 110,
      align: "right",
      render: (r) => fmtNumber(r.items),
      sortValue: (r) => r.items,
    },
    {
      key: "revenue",
      header: t("reports.col.revenue"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.revenue)}</span>,
      sortValue: (r) => r.revenue,
    },
    {
      key: "buy",
      header: t("reports.col.buy"),
      align: "right",
      render: (r) => fmtMoney(r.buy),
      sortValue: (r) => r.buy,
    },
    {
      key: "net",
      header: t("reports.col.net"),
      align: "right",
      render: (r) => (
        <span className={`font-semibold ${r.net < 0 ? "text-rose-600" : r.net > 0 ? "text-emerald-700" : "text-stone-400"}`}>
          {fmtMoney(r.net)}
        </span>
      ),
      sortValue: (r) => r.net,
    },
  ];

  const chartData = rows
    .filter((r) => r.revenue > 0 || r.buy > 0)
    .map((r) => ({ label: fmtDay(r.date), value: r.revenue, hint: t("dashboard.chart.revenue.invoices", { count: r.invoices }) }));

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            // Kỳ "Tất cả": from = null, gửi to = null luôn để AI và câu hỏi cùng nói "toàn bộ thời gian".
            ask(
              period.from && period.to
                ? t("assistant.ask.revenue.prompt", {
                    branch: selected?.name ?? t("branch.all"),
                    range: t("assistant.ask.range", { from: fmtDate(period.from), to: fmtDate(period.to) }),
                  })
                : t("assistant.ask.revenue.promptAll", { branch: selected?.name ?? t("branch.all") }),
              { report: "revenue", from: period.from, to: period.from ? period.to : null },
            )
          }
          className="rounded-full border border-gold/60 bg-paper px-3 py-1.5 text-sm font-medium text-ink outline-none transition-colors hover:border-gold hover:bg-gold/10 focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          {t("assistant.ask.revenue.button")}
        </button>
      </div>
      <KpiTiles
        items={[
          {
            key: "revenue",
            label: t("reports.kpi.revenue"),
            value: `${fmtMoney(total.revenue)} đ`,
            hint: t("reports.revenue.kpi.revenueHint", { count: total.invoices }),
            icon: TrendingUp,
            tone: "gold",
          },
          { key: "buy", label: t("reports.kpi.buy"), value: `${fmtMoney(total.buy)} đ`, icon: PackagePlus },
          {
            key: "net",
            label: t("reports.kpi.net"),
            value: `${fmtMoney(total.net)} đ`,
            icon: Wallet,
            tone: total.net < 0 ? "negative" : "positive",
          },
          {
            key: "items",
            label: t("reports.kpi.items"),
            value: fmtNumber(total.items),
            hint: t("dashboard.unit.items"),
            icon: ReceiptText,
          },
        ]}
      />

      <ChartCard title={t("reports.revenue.chart")} description={t("reports.revenue.chartDesc")}>
        {chartData.length === 0 ? (
          <EmptyChart icon={TrendingUp} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <ColumnChart data={chartData} format={fmtCompact} seriesName={t("reports.col.revenue")} />
        )}
      </ChartCard>

      <TableCard title={t("reports.revenue.table")} subtitle={t("reports.rows", { count: rows.length })} className="min-h-[420px] flex-1">
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.date}
          footer={{
            label: t("reports.total"),
            values: {
              invoices: fmtNumber(total.invoices),
              items: fmtNumber(total.items),
              revenue: fmtMoney(total.revenue),
              buy: fmtMoney(total.buy),
              net: fmtMoney(total.net),
            },
          }}
          defaultSort={{ key: "date", dir: "desc" }}
          empty={{
            icon: <ReceiptText size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
