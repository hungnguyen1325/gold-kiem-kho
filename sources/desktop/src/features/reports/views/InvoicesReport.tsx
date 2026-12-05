import { useMemo, useState } from "react";
import { PackagePlus, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import { fmtTransactionDate, fold } from "../../products/lib/catalog";
import { fetchInvoices, type SalesInvoice } from "../../sales/actions/sales";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

const EMPTY: SalesInvoice[] = [];

/** Danh sách hóa đơn trong kỳ, kèm tiền bán, tiền thu mua và thanh toán. */
export default function InvoicesReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useAsyncData(EMPTY, () => fetchInvoices({ branchId, from: period.from, to: period.to }), [
    branchId,
    period.from,
    period.to,
    refreshKey,
  ]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return state.data;
    return state.data.filter((i) =>
      [i.invoiceNo, i.customerName ?? "", i.customerPhone ?? "", i.staffName ?? "", i.note ?? ""].some((s) =>
        fold(s).includes(q),
      ),
    );
  }, [state.data, query]);

  const total = useMemo(
    () => ({
      invoices: rows.length,
      sell: rows.reduce((s, i) => s + i.sellAmount, 0),
      buy: rows.reduce((s, i) => s + i.buyAmount, 0),
      net: rows.reduce((s, i) => s + i.netAmount, 0),
      cash: rows.reduce((s, i) => s + i.cashAmount, 0),
      transfer: rows.reduce((s, i) => s + i.transferAmount, 0),
    }),
    [rows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<SalesInvoice>[] = [
    {
      key: "invoiceNo",
      header: t("reports.col.invoiceNo"),
      width: 130,
      render: (r) => <span className="font-semibold tracking-wide text-ink tabular-nums">{r.invoiceNo}</span>,
      sortValue: (r) => r.invoiceNo,
    },
    {
      key: "date",
      header: t("reports.col.date"),
      width: 180,
      render: (r) => fmtTransactionDate(r.invoiceDate, r.transactionTime),
      sortValue: (r) => r.invoiceDate,
    },
    {
      key: "customer",
      header: t("reports.col.customer"),
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{r.customerName ?? t("reports.walkIn")}</p>
          {r.customerPhone && <p className="truncate text-[11px] text-stone-400">{r.customerPhone}</p>}
        </div>
      ),
      title: (r) => [r.customerName ?? t("reports.walkIn"), r.customerPhone].filter(Boolean).join(" · "),
      sortValue: (r) => r.customerName ?? "",
    },
    {
      key: "staff",
      header: t("reports.col.staff"),
      width: 140,
      render: (r) => <span className="text-stone-600">{r.staffName ?? "—"}</span>,
      sortValue: (r) => r.staffName ?? "",
    },
    {
      key: "items",
      header: t("reports.col.soldItems"),
      width: 180,
      align: "right",
      render: (r) => fmtNumber(r.sellCount),
      sortValue: (r) => r.sellCount,
    },
    {
      key: "sell",
      header: t("reports.col.revenue"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.sellAmount)}</span>,
      sortValue: (r) => r.sellAmount,
    },
    {
      key: "buy",
      header: t("reports.col.buy"),
      align: "right",
      render: (r) => fmtMoney(r.buyAmount),
      sortValue: (r) => r.buyAmount,
    },
    {
      key: "net",
      header: t("reports.col.net"),
      align: "right",
      render: (r) => <span className={r.netAmount < 0 ? "text-rose-600" : "text-ink"}>{fmtMoney(r.netAmount)}</span>,
      sortValue: (r) => r.netAmount,
    },
    {
      key: "cash",
      header: t("reports.col.cash"),
      align: "right",
      render: (r) => fmtMoney(r.cashAmount),
      sortValue: (r) => r.cashAmount,
    },
    {
      key: "transfer",
      header: t("reports.col.transfer"),
      align: "right",
      render: (r) => fmtMoney(r.transferAmount),
      sortValue: (r) => r.transferAmount,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "invoices",
            label: t("reports.kpi.invoices"),
            value: fmtNumber(total.invoices),
            hint: t("reports.invoices.kpi.countHint"),
            icon: ReceiptText,
            tone: "gold",
          },
          { key: "revenue", label: t("reports.kpi.revenue"), value: `${fmtMoney(total.sell)} đ`, icon: TrendingUp },
          { key: "buy", label: t("reports.kpi.buy"), value: `${fmtMoney(total.buy)} đ`, icon: PackagePlus },
          {
            key: "net",
            label: t("reports.kpi.net"),
            value: `${fmtMoney(total.net)} đ`,
            icon: Wallet,
            tone: total.net < 0 ? "negative" : "positive",
          },
        ]}
      />

      <TableCard
        title={t("reports.invoices.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[540px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.invoices.search")}
            className="h-8! max-w-[260px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "date", dir: "desc" }}
          footer={{
            label: t("reports.total"),
            values: {
              items: fmtNumber(rows.reduce((s, i) => s + i.sellCount, 0)),
              sell: fmtMoney(total.sell),
              buy: fmtMoney(total.buy),
              net: fmtMoney(total.net),
              cash: fmtMoney(total.cash),
              transfer: fmtMoney(total.transfer),
            },
          }}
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
