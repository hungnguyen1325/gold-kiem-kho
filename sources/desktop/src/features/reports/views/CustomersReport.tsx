import { useMemo, useState } from "react";
import { ReceiptText, TrendingUp, Users, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import ChartCard from "../../overview/components/ChartCard";
import EmptyChart from "../../overview/components/EmptyChart";
import RankBars from "../../overview/components/RankBars";
import { fmtDate, fold } from "../../products/lib/catalog";
import { fetchInvoices, type SalesInvoice } from "../../sales/actions/sales";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  id: string;
  customer: string;
  phone: string;
  invoices: number;
  items: number;
  revenue: number;
  buy: number;
  last: string;
}

/** Doanh thu theo khách hàng: số lần mua, số món và lần mua gần nhất. */
export default function CustomersReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useAsyncData<SalesInvoice[]>([], () => fetchInvoices({ branchId, from: period.from, to: period.to }), [
    branchId,
    period.from,
    period.to,
    refreshKey,
  ]);

  const allRows = useMemo(() => {
    const map = new Map<string, Row>();
    for (const inv of state.data) {
      const name = inv.customerName?.trim() || t("reports.walkIn");
      const id = inv.customerId ?? `name:${fold(name)}`;
      const row = map.get(id) ?? { id, customer: name, phone: "", invoices: 0, items: 0, revenue: 0, buy: 0, last: "" };
      row.invoices += 1;
      row.items += inv.sellCount;
      row.revenue += inv.sellAmount;
      row.buy += inv.buyAmount;
      if (!row.phone && inv.customerPhone) row.phone = inv.customerPhone;
      if (inv.invoiceDate > row.last) row.last = inv.invoiceDate;
      map.set(id, row);
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }, [state.data, t]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return q ? allRows.filter((r) => fold(`${r.customer} ${r.phone}`).includes(q)) : allRows;
  }, [allRows, query]);

  const total = useMemo(
    () => ({
      customers: allRows.length,
      invoices: allRows.reduce((s, r) => s + r.invoices, 0),
      revenue: allRows.reduce((s, r) => s + r.revenue, 0),
      buy: allRows.reduce((s, r) => s + r.buy, 0),
    }),
    [allRows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "customer",
      header: t("reports.col.customer"),
      render: (r) => <span className="font-medium text-ink">{r.customer}</span>,
      sortValue: (r) => r.customer,
    },
    {
      key: "phone",
      header: t("reports.col.phone"),
      width: 140,
      render: (r) => <span className="text-stone-600 tabular-nums">{r.phone || "—"}</span>,
      sortValue: (r) => r.phone,
    },
    {
      key: "invoices",
      header: t("reports.col.invoices"),
      width: 110,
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
      key: "last",
      header: t("reports.col.last"),
      width: 130,
      render: (r) => <span className="text-stone-500">{r.last ? fmtDate(r.last) : "—"}</span>,
      sortValue: (r) => r.last,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "customers",
            label: t("reports.kpi.customers"),
            value: fmtNumber(total.customers),
            hint: t("reports.customers.kpi.countHint"),
            icon: Users,
            tone: "gold",
          },
          { key: "invoices", label: t("reports.kpi.invoices"), value: fmtNumber(total.invoices), icon: ReceiptText },
          { key: "revenue", label: t("reports.kpi.revenue"), value: `${fmtMoney(total.revenue)} đ`, icon: TrendingUp },
          {
            key: "avg",
            label: t("reports.kpi.revenuePerCustomer"),
            value: `${fmtMoney(total.customers > 0 ? total.revenue / total.customers : 0)} đ`,
            icon: Wallet,
          },
        ]}
      />

      <ChartCard title={t("reports.customers.chart")} description={t("reports.customers.chartDesc")}>
        {allRows.length === 0 ? (
          <EmptyChart icon={Users} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <RankBars
            items={allRows.slice(0, 6).map((r) => ({
              id: r.id,
              label: r.customer,
              value: r.revenue,
              hint: t("reports.customers.rankHint", { count: r.invoices }),
            }))}
            format={(n) => `${fmtMoney(n)} đ`}
          />
        )}
      </ChartCard>

      <TableCard
        title={t("reports.customers.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[420px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.customers.search")}
            className="h-8! max-w-[260px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "revenue", dir: "desc" }}
          footer={{
            label: t("reports.total"),
            values: {
              invoices: fmtNumber(total.invoices),
              items: fmtNumber(allRows.reduce((s, r) => s + r.items, 0)),
              revenue: fmtMoney(total.revenue),
              buy: fmtMoney(total.buy),
            },
          }}
          empty={{
            icon: <Users size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
