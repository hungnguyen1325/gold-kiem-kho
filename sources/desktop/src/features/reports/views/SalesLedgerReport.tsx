import { useMemo, useState } from "react";
import { ScrollText, TrendingUp, Weight } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import { fmtTransactionDate, fold } from "../../products/lib/catalog";
import { fmtMoney, fmtNumber, fmtWeight } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { SaleLine } from "../lib/sales";
import { useSaleLines } from "../lib/sales";
import type { ReportProps } from "../lib/types";

/** Bảng kê bán hàng: từng món đã bán trong kỳ, kèm giá, công, đá và thành tiền. */
export default function SalesLedgerReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useSaleLines({ branchId, period, refreshKey });

  const rows = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return state.data;
    return state.data.filter((line) =>
      [line.invoiceNo, line.customerName ?? "", line.code, line.subCode ?? "", line.name, line.productGroupName ?? "", line.staffName ?? ""].some(
        (value) => fold(value).includes(q),
      ),
    );
  }, [state.data, query]);

  const total = useMemo(
    () => ({
      invoices: new Set(rows.map((line) => line.invoiceId)).size,
      qty: rows.reduce((sum, line) => sum + line.qty, 0),
      weight: rows.reduce((sum, line) => sum + line.goldWeight, 0),
      revenue: rows.reduce((sum, line) => sum + line.amount, 0),
    }),
    [rows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<SaleLine>[] = [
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
      width: 105,
      render: (r) => fmtTransactionDate(r.invoiceDate, r.transactionTime),
      sortValue: (r) => r.invoiceDate,
    },
    {
      key: "customer",
      header: t("reports.col.customer"),
      width: 160,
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
      key: "code",
      header: t("reports.col.code"),
      width: 125,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate text-stone-600 tabular-nums">{r.code}</p>
          {r.subCode && <p className="truncate text-[11px] text-stone-400 tabular-nums">{r.subCode}</p>}
        </div>
      ),
      title: (r) => [r.code, r.subCode].filter(Boolean).join(" · "),
      sortValue: (r) => r.code,
    },
    {
      key: "name",
      header: t("reports.col.product"),
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{r.name}</p>
          {r.productGroupName && <p className="truncate text-[11px] text-stone-400">{r.productGroupName}</p>}
        </div>
      ),
      title: (r) => [r.name, r.productGroupName].filter(Boolean).join(" · "),
      sortValue: (r) => r.name,
    },
    {
      key: "qty",
      header: t("reports.col.qty"),
      width: 64,
      align: "right",
      render: (r) => fmtNumber(r.qty),
      sortValue: (r) => r.qty,
    },
    {
      key: "weight",
      header: t("reports.col.weight"),
      width: 180,
      align: "right",
      render: (r) => fmtWeight(r.goldWeight),
      sortValue: (r) => r.goldWeight,
    },
    {
      key: "price",
      header: t("reports.col.price"),
      width: 115,
      align: "right",
      render: (r) => fmtMoney(r.price),
      sortValue: (r) => r.price,
    },
    {
      key: "labor",
      header: t("reports.col.labor"),
      width: 180,
      align: "right",
      render: (r) => fmtMoney(r.laborFee),
      sortValue: (r) => r.laborFee,
    },
    {
      key: "stoneFee",
      header: t("reports.col.stoneFee"),
      width: 180,
      align: "right",
      render: (r) => fmtMoney(r.stoneFee),
      sortValue: (r) => r.stoneFee,
    },
    {
      key: "amount",
      header: t("reports.col.amount"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.amount)}</span>,
      sortValue: (r) => r.amount,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "lines",
            label: t("reports.kpi.lines"),
            value: fmtNumber(rows.length),
            hint: t("reports.ledger.kpi.linesHint", { count: total.invoices }),
            icon: ScrollText,
            tone: "gold",
          },
          { key: "qty", label: t("reports.kpi.items"), value: fmtNumber(total.qty), icon: ScrollText },
          {
            key: "weight",
            label: t("reports.kpi.weight"),
            value: fmtWeight(total.weight),
            hint: t("sales.col.gold"),
            icon: Weight,
          },
          { key: "revenue", label: t("reports.kpi.revenue"), value: `${fmtMoney(total.revenue)} đ`, icon: TrendingUp },
        ]}
      />

      <TableCard
        title={t("reports.ledger.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[600px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.ledger.search")}
            className="h-8! max-w-[280px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => `${r.invoiceId}-${r.lineNo}`}
          defaultSort={{ key: "date", dir: "desc" }}
          storageKey="reports.salesLedger"
          footer={{
            label: t("reports.total"),
            values: {
              qty: fmtNumber(total.qty),
              weight: fmtWeight(total.weight),
              amount: fmtMoney(total.revenue),
            },
          }}
          empty={{
            icon: <ScrollText size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
