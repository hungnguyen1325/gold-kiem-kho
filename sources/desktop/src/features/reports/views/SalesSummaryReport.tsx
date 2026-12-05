import { useMemo, useState } from "react";
import { BadgeDollarSign, Boxes, Percent, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import { fmtTransactionDate, fold } from "../../products/lib/catalog";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { InvoiceProfit, ProductProfit } from "../lib/sales";
import { invoiceProfits, productProfits, useSaleLines } from "../lib/sales";
import type { ReportProps } from "../lib/types";

const fmtPct = (value: number) => `${fmtNumber(value)} %`;

const profitClass = (value: number) =>
  value < 0 ? "text-rose-600" : value > 0 ? "text-emerald-700" : "text-stone-400";

/** Tổng hợp lãi lỗ: lãi lỗ từng hóa đơn và tổng hợp lãi theo từng mặt hàng. */
export default function SalesSummaryReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [invoiceQuery, setInvoiceQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const state = useSaleLines({ branchId, period, refreshKey });

  const invoiceRows = useMemo(() => invoiceProfits(state.data), [state.data]);
  const productRows = useMemo(() => productProfits(state.data), [state.data]);

  const invoices = useMemo(() => {
    const q = fold(invoiceQuery.trim());
    if (!q) return invoiceRows;
    return invoiceRows.filter((row) =>
      [row.invoiceNo, row.customerName ?? "", row.staffName ?? ""].some((value) => fold(value).includes(q)),
    );
  }, [invoiceRows, invoiceQuery]);

  const products = useMemo(() => {
    const q = fold(productQuery.trim());
    if (!q) return productRows;
    return productRows.filter((row) =>
      [row.code, row.name, row.groupName ?? ""].some((value) => fold(value).includes(q)),
    );
  }, [productRows, productQuery]);

  const total = useMemo(() => {
    const revenue = invoiceRows.reduce((sum, row) => sum + row.revenue, 0);
    const cost = invoiceRows.reduce((sum, row) => sum + row.cost, 0);
    const profit = revenue - cost;
    return {
      invoices: invoiceRows.length,
      items: invoiceRows.reduce((sum, row) => sum + row.items, 0),
      revenue,
      cost,
      profit,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
    };
  }, [invoiceRows]);

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const invoiceColumns: Column<InvoiceProfit>[] = [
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
      width: 170,
      render: (r) => <span className="truncate font-medium text-ink">{r.customerName ?? t("reports.walkIn")}</span>,
      title: (r) => r.customerName ?? t("reports.walkIn"),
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
      width: 95,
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

  const productColumns: Column<ProductProfit>[] = [
    {
      key: "name",
      header: t("reports.col.product"),
      render: (r) => <span className="truncate font-medium text-ink">{r.name}</span>,
      title: (r) => r.name,
      sortValue: (r) => r.name,
    },
    {
      key: "group",
      header: t("reports.col.group"),
      width: 150,
      render: (r) => <span className="truncate text-stone-600">{r.groupName ?? "—"}</span>,
      sortValue: (r) => r.groupName ?? "",
    },
    {
      key: "invoices",
      header: t("reports.col.invoices"),
      width: 95,
      align: "right",
      render: (r) => fmtNumber(r.invoices),
      sortValue: (r) => r.invoices,
    },
    {
      key: "qty",
      header: t("reports.col.soldItems"),
      width: 95,
      align: "right",
      render: (r) => fmtNumber(r.qty),
      sortValue: (r) => r.qty,
    },
    {
      key: "avgRevenue",
      header: t("reports.col.avgSell"),
      align: "right",
      render: (r) => fmtMoney(r.avgRevenue),
      sortValue: (r) => r.avgRevenue,
    },
    {
      key: "avgCost",
      header: t("reports.col.avgCapital"),
      align: "right",
      render: (r) => fmtMoney(r.avgCost),
      sortValue: (r) => r.avgCost,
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
            hint: t("reports.summary.kpi.revenueHint", { count: total.invoices }),
            icon: TrendingUp,
            tone: "gold",
          },
          {
            key: "cost",
            label: t("reports.col.capital"),
            value: `${fmtMoney(total.cost)} đ`,
            hint: t("reports.summary.kpi.costHint", { count: total.items }),
            icon: Wallet,
          },
          {
            key: "profit",
            label: t("reports.kpi.profit"),
            value: `${fmtMoney(total.profit)} đ`,
            hint: t("reports.summary.kpi.profitHint"),
            icon: BadgeDollarSign,
            tone: total.profit < 0 ? "negative" : "positive",
          },
          {
            key: "margin",
            label: t("reports.kpi.margin"),
            value: fmtPct(total.margin),
            hint: t("reports.summary.kpi.marginHint"),
            icon: Percent,
            tone: total.margin < 0 ? "negative" : "default",
          },
        ]}
      />

      <TableCard
        title={t("reports.summary.table")}
        subtitle={t("reports.rows", { count: invoices.length })}
        className="h-[360px]"
        actions={
          <SearchBox
            value={invoiceQuery}
            onChange={setInvoiceQuery}
            placeholder={t("reports.summary.search")}
            className="h-8! max-w-[260px]"
          />
        }
      >
        <DataTable
          rows={invoices}
          columns={invoiceColumns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "date", dir: "desc" }}
          storageKey="reports.salesSummary"
          footer={{
            label: t("reports.total"),
            values: {
              items: fmtNumber(total.items),
              revenue: fmtMoney(total.revenue),
              cost: fmtMoney(total.cost),
              profit: fmtMoney(total.profit),
              margin: fmtPct(total.margin),
            },
          }}
          empty={{
            icon: <ReceiptText size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>

      <TableCard
        title={t("reports.summary.itemsTable")}
        subtitle={t("reports.rows", { count: products.length })}
        className="min-h-[420px] flex-1"
        actions={
          <SearchBox
            value={productQuery}
            onChange={setProductQuery}
            placeholder={t("reports.summary.itemsSearch")}
            className="h-8! max-w-[240px]"
          />
        }
      >
        <DataTable
          rows={products}
          columns={productColumns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "profit", dir: "desc" }}
          storageKey="reports.salesSummaryItems"
          footer={{
            label: t("reports.total"),
            values: {
              invoices: fmtNumber(total.invoices),
              qty: fmtNumber(total.items),
              profit: fmtMoney(total.profit),
              margin: fmtPct(total.margin),
            },
          }}
          empty={{
            icon: <Boxes size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
