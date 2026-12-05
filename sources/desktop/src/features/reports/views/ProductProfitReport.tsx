import { useMemo, useState } from "react";
import { BadgeDollarSign, Percent, ScrollText, TrendingUp, Wallet } from "lucide-react";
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

const fmtPct = (value: number) => `${fmtNumber(value)} %`;

const profitClass = (value: number) =>
  value < 0 ? "text-rose-600" : value > 0 ? "text-emerald-700" : "text-stone-400";

/** Chi tiết lãi từng mặt hàng: lãi mỗi dòng = giá bán thực nhận − tiền vốn của món. */
export default function ProductProfitReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useSaleLines({ branchId, period, refreshKey });

  const rows = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return state.data;
    return state.data.filter((line) =>
      [line.invoiceNo, line.code, line.subCode ?? "", line.name, line.productGroupName ?? "", line.staffName ?? ""].some(
        (value) => fold(value).includes(q),
      ),
    );
  }, [state.data, query]);

  const total = useMemo(() => {
    const revenue = rows.reduce((sum, line) => sum + line.revenue, 0);
    const cost = rows.reduce((sum, line) => sum + line.cost, 0);
    const profit = revenue - cost;
    return {
      qty: rows.reduce((sum, line) => sum + line.qty, 0),
      weight: rows.reduce((sum, line) => sum + line.goldWeight, 0),
      revenue,
      cost,
      profit,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
    };
  }, [rows]);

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
      key: "revenue",
      header: t("reports.col.revenue"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.revenue)}</span>,
      sortValue: (r) => r.revenue,
    },
    {
      key: "cost",
      header: t("reports.col.capital"),
      align: "right",
      render: (r) => fmtMoney(r.cost),
      sortValue: (r) => r.cost,
    },
    {
      key: "profit",
      header: t("reports.col.profit"),
      align: "right",
      render: (r) => <span className={`font-semibold ${profitClass(r.profit)}`}>{fmtMoney(r.profit)}</span>,
      sortValue: (r) => r.profit,
    },
    {
      key: "margin",
      header: t("reports.col.margin"),
      width: 105,
      align: "right",
      render: (r) => <span className={profitClass(r.profit)}>{fmtPct(r.margin)}</span>,
      sortValue: (r) => r.margin,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "revenue",
            label: t("reports.kpi.revenue"),
            value: `${fmtMoney(total.revenue)} đ`,
            hint: t("reports.productProfit.kpi.revenueHint", { count: rows.length }),
            icon: TrendingUp,
            tone: "gold",
          },
          {
            key: "cost",
            label: t("reports.col.capital"),
            value: `${fmtMoney(total.cost)} đ`,
            hint: t("reports.productProfit.kpi.costHint", { count: total.qty }),
            icon: Wallet,
          },
          {
            key: "profit",
            label: t("reports.kpi.profit"),
            value: `${fmtMoney(total.profit)} đ`,
            hint: t("reports.productProfit.kpi.profitHint"),
            icon: BadgeDollarSign,
            tone: total.profit < 0 ? "negative" : "positive",
          },
          {
            key: "margin",
            label: t("reports.kpi.margin"),
            value: fmtPct(total.margin),
            hint: t("reports.productProfit.kpi.marginHint"),
            icon: Percent,
            tone: total.margin < 0 ? "negative" : "default",
          },
        ]}
      />

      <TableCard
        title={t("reports.productProfit.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[600px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.productProfit.search")}
            className="h-8! max-w-[280px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => `${r.invoiceId}-${r.lineNo}`}
          defaultSort={{ key: "date", dir: "desc" }}
          storageKey="reports.productProfit"
          footer={{
            label: t("reports.total"),
            values: {
              qty: fmtNumber(total.qty),
              weight: fmtWeight(total.weight),
              revenue: fmtMoney(total.revenue),
              cost: fmtMoney(total.cost),
              profit: fmtMoney(total.profit),
              margin: fmtPct(total.margin),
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
