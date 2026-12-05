import { useMemo, useState } from "react";
import { ReceiptText, TrendingUp, UserRound, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import ChartCard from "../../overview/components/ChartCard";
import EmptyChart from "../../overview/components/EmptyChart";
import RankBars from "../../overview/components/RankBars";
import { fold } from "../../products/lib/catalog";
import { fetchInvoices, type SalesInvoice } from "../../sales/actions/sales";
import { fmtMoney, fmtNumber } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  id: string;
  staff: string;
  invoices: number;
  items: number;
  revenue: number;
  buy: number;
  avg: number;
}

/** Hiệu suất bán hàng theo nhân viên đứng hóa đơn. */
export default function StaffReport({ branchId, period, refreshKey }: ReportProps) {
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
      const staff = inv.staffName?.trim() || t("reports.noStaff");
      const row = map.get(staff) ?? { id: staff, staff, invoices: 0, items: 0, revenue: 0, buy: 0, avg: 0 };
      row.invoices += 1;
      row.items += inv.sellCount;
      row.revenue += inv.sellAmount;
      row.buy += inv.buyAmount;
      map.set(staff, row);
    }
    return [...map.values()]
      .map((r) => ({ ...r, avg: r.invoices > 0 ? r.revenue / r.invoices : 0 }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [state.data, t]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return q ? allRows.filter((r) => fold(r.staff).includes(q)) : allRows;
  }, [allRows, query]);

  const total = useMemo(
    () => ({
      staff: allRows.length,
      invoices: allRows.reduce((s, r) => s + r.invoices, 0),
      revenue: allRows.reduce((s, r) => s + r.revenue, 0),
      buy: allRows.reduce((s, r) => s + r.buy, 0),
    }),
    [allRows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "staff",
      header: t("reports.col.staff"),
      render: (r) => <span className="font-medium text-ink">{r.staff}</span>,
      sortValue: (r) => r.staff,
    },
    {
      key: "invoices",
      header: t("reports.col.invoices"),
      width: 120,
      align: "right",
      render: (r) => fmtNumber(r.invoices),
      sortValue: (r) => r.invoices,
    },
    {
      key: "items",
      header: t("reports.col.soldItems"),
      width: 120,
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
      key: "avg",
      header: t("reports.col.avg"),
      align: "right",
      render: (r) => fmtMoney(r.avg),
      sortValue: (r) => r.avg,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "staff",
            label: t("reports.kpi.staff"),
            value: fmtNumber(total.staff),
            hint: allRows[0] ? t("reports.staff.kpi.top", { name: allRows[0].staff }) : undefined,
            icon: UserRound,
            tone: "gold",
          },
          { key: "invoices", label: t("reports.kpi.invoices"), value: fmtNumber(total.invoices), icon: ReceiptText },
          { key: "revenue", label: t("reports.kpi.revenue"), value: `${fmtMoney(total.revenue)} đ`, icon: TrendingUp },
          {
            key: "avg",
            label: t("reports.kpi.revenuePerStaff"),
            value: `${fmtMoney(total.staff > 0 ? total.revenue / total.staff : 0)} đ`,
            icon: Wallet,
          },
        ]}
      />

      <ChartCard title={t("reports.staff.chart")} description={t("reports.staff.chartDesc")}>
        {allRows.length === 0 ? (
          <EmptyChart icon={UserRound} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <RankBars
            items={allRows.slice(0, 6).map((r) => ({
              id: r.id,
              label: r.staff,
              value: r.revenue,
              hint: t("reports.staff.rankHint", { count: r.invoices }),
            }))}
            format={(n) => `${fmtMoney(n)} đ`}
          />
        )}
      </ChartCard>

      <TableCard
        title={t("reports.staff.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[420px] flex-1"
        actions={
          <SearchBox value={query} onChange={setQuery} placeholder={t("reports.staff.search")} className="h-8! max-w-[260px]" />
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
              avg: fmtMoney(total.invoices > 0 ? total.revenue / total.invoices : 0),
            },
          }}
          empty={{
            icon: <UserRound size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
