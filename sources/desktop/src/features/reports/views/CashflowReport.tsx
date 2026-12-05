import { useMemo } from "react";
import { ArrowDownLeft, ArrowUpRight, Scale, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import ChartCard from "../../overview/components/ChartCard";
import ColumnChart from "../../overview/components/ColumnChart";
import EmptyChart from "../../overview/components/EmptyChart";
import { fmtCompact, fmtDay } from "../../overview/lib/format";
import { fmtDate } from "../../products/lib/catalog";
import { fetchReceipts } from "../../receipts/actions/receipts";
import { fetchInvoices, type SalesInvoice } from "../../sales/actions/sales";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import { dayAxis } from "../lib/period";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  date: string;
  salesIn: number;
  refunds: number;
  purchaseOut: number;
  net: number;
}

interface Data {
  invoices: SalesInvoice[];
  receipts: Awaited<ReturnType<typeof fetchReceipts>>;
}

const EMPTY: Data = { invoices: [], receipts: [] };

/** Dòng tiền theo ngày: tiền thu từ bán hàng, tiền trả khách và tiền trả nhà cung cấp. */
export default function CashflowReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const state = useAsyncData<Data>(
    EMPTY,
    async () => {
      const [invoices, receipts] = await Promise.all([
        fetchInvoices({ branchId, from: period.from, to: period.to }),
        fetchReceipts({ branchId, from: period.from, to: period.to }),
      ]);
      return { invoices, receipts };
    },
    [branchId, period.from, period.to, refreshKey],
  );
  const { invoices, receipts } = state.data;

  const rows = useMemo(() => {
    const axis = dayAxis(period, [...invoices.map((i) => i.invoiceDate), ...receipts.map((r) => r.receiptDate)]);
    const map = new Map<string, Row>(
      axis.map((date) => [date, { date, salesIn: 0, refunds: 0, purchaseOut: 0, net: 0 }]),
    );
    for (const inv of invoices) {
      const row = map.get(inv.invoiceDate);
      if (!row) continue;
      if (inv.netAmount >= 0) row.salesIn += inv.netAmount;
      else row.refunds += -inv.netAmount;
    }
    for (const r of receipts) {
      const row = map.get(r.receiptDate);
      if (!row) continue;
      row.purchaseOut += r.cashPaidCost + r.transferPaidCost;
    }
    for (const row of map.values()) row.net = row.salesIn - row.refunds - row.purchaseOut;
    return axis.map((date) => map.get(date)!);
  }, [invoices, receipts, period]);

  const total = useMemo(
    () => ({
      salesIn: rows.reduce((s, r) => s + r.salesIn, 0),
      refunds: rows.reduce((s, r) => s + r.refunds, 0),
      purchaseOut: rows.reduce((s, r) => s + r.purchaseOut, 0),
      net: rows.reduce((s, r) => s + r.net, 0),
      receipts: receipts.length,
    }),
    [rows, receipts.length],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "date",
      header: t("reports.col.date"),
      width: 140,
      render: (r) => <span className="font-medium text-ink">{fmtDate(r.date)}</span>,
      sortValue: (r) => r.date,
    },
    {
      key: "salesIn",
      header: t("reports.col.cashIn"),
      align: "right",
      render: (r) => <span className="font-semibold text-emerald-700">{fmtMoney(r.salesIn)}</span>,
      sortValue: (r) => r.salesIn,
    },
    {
      key: "refunds",
      header: t("reports.col.refund"),
      align: "right",
      render: (r) => <span className="text-rose-600">{fmtMoney(r.refunds)}</span>,
      sortValue: (r) => r.refunds,
    },
    {
      key: "purchaseOut",
      header: t("reports.col.purchaseOut"),
      align: "right",
      render: (r) => <span className="text-rose-600">{fmtMoney(r.purchaseOut)}</span>,
      sortValue: (r) => r.purchaseOut,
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

  const chartData = rows.map((r) => ({
    label: fmtDay(r.date),
    value: r.salesIn,
    hint: t("reports.cashflow.chartHint", { value: `${fmtMoney(r.net)} đ` }),
  }));

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "in",
            label: t("reports.kpi.cashIn"),
            value: `${fmtMoney(total.salesIn)} đ`,
            hint: t("reports.cashflow.kpi.inHint"),
            icon: ArrowDownLeft,
            tone: "positive",
          },
          {
            key: "out",
            label: t("reports.kpi.cashOut"),
            value: `${fmtMoney(total.refunds + total.purchaseOut)} đ`,
            hint: t("reports.cashflow.kpi.outHint", { count: total.receipts }),
            icon: ArrowUpRight,
            tone: "negative",
          },
          {
            key: "net",
            label: t("reports.kpi.cashNet"),
            value: `${fmtMoney(total.net)} đ`,
            hint: t("reports.cashflow.kpi.netHint"),
            icon: Scale,
            tone: total.net < 0 ? "negative" : "positive",
          },
          {
            key: "receipts",
            label: t("reports.kpi.receipts"),
            value: fmtNumber(total.receipts),
            hint: t("reports.cashflow.kpi.receiptHint"),
            icon: Wallet,
          },
        ]}
      />

      <ChartCard title={t("reports.cashflow.chart")} description={t("reports.cashflow.chartDesc")}>
        {chartData.length === 0 ? (
          <EmptyChart icon={Wallet} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <ColumnChart data={chartData} format={fmtCompact} seriesName={t("reports.col.cashIn")} />
        )}
      </ChartCard>

      <TableCard title={t("reports.cashflow.table")} subtitle={t("reports.rows", { count: rows.length })} className="min-h-[420px] flex-1">
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.date}
          defaultSort={{ key: "date", dir: "desc" }}
          footer={{
            label: t("reports.total"),
            values: {
              salesIn: fmtMoney(total.salesIn),
              refunds: fmtMoney(total.refunds),
              purchaseOut: fmtMoney(total.purchaseOut),
              net: fmtMoney(total.net),
            },
          }}
          empty={{
            icon: <Wallet size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
