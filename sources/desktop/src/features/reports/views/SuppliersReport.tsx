import { useMemo, useState } from "react";
import { Handshake, PackagePlus, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import ChartCard from "../../overview/components/ChartCard";
import EmptyChart from "../../overview/components/EmptyChart";
import RankBars from "../../overview/components/RankBars";
import { suppliersApi } from "../../partners/actions/partners";
import { fmtDate, fold } from "../../products/lib/catalog";
import { fetchReceipts } from "../../receipts/actions/receipts";
import { fmtMoney, fmtNumber, fmtWeight } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  id: string;
  supplier: string;
  receipts: number;
  weight: number;
  cost: number;
  paid: number;
  debt: number;
  last: string;
}

interface Data {
  receipts: Awaited<ReturnType<typeof fetchReceipts>>;
  suppliers: Awaited<ReturnType<typeof suppliersApi.list>>;
}

const EMPTY: Data = { receipts: [], suppliers: [] };

/** Nhập hàng theo nhà cung cấp: tổng mua, đã trả và công nợ còn lại. */
export default function SuppliersReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useAsyncData<Data>(
    EMPTY,
    async () => {
      const [receipts, suppliers] = await Promise.all([
        fetchReceipts({ branchId, from: period.from, to: period.to }),
        suppliersApi.list(),
      ]);
      return { receipts, suppliers };
    },
    [branchId, period.from, period.to, refreshKey],
  );
  const { receipts, suppliers } = state.data;

  const nameOf = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers]);

  const allRows = useMemo(() => {
    const map = new Map<string, Row>();
    for (const r of receipts) {
      const id = r.supplierId ?? "none";
      const row = map.get(id) ?? {
        id,
        supplier: nameOf.get(id) ?? t("reports.noSupplier"),
        receipts: 0,
        weight: 0,
        cost: 0,
        paid: 0,
        debt: 0,
        last: "",
      };
      row.receipts += 1;
      row.weight += r.goldWeight;
      row.cost += r.totalCost;
      row.paid += r.cashPaidCost + r.transferPaidCost;
      row.debt += r.debt;
      if (r.receiptDate > row.last) row.last = r.receiptDate;
      map.set(id, row);
    }
    return [...map.values()].sort((a, b) => b.cost - a.cost);
  }, [receipts, nameOf, t]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return q ? allRows.filter((r) => fold(r.supplier).includes(q)) : allRows;
  }, [allRows, query]);

  const total = useMemo(
    () => ({
      suppliers: allRows.length,
      receipts: allRows.reduce((s, r) => s + r.receipts, 0),
      weight: allRows.reduce((s, r) => s + r.weight, 0),
      cost: allRows.reduce((s, r) => s + r.cost, 0),
      paid: allRows.reduce((s, r) => s + r.paid, 0),
      debt: allRows.reduce((s, r) => s + r.debt, 0),
    }),
    [allRows],
  );

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "supplier",
      header: t("reports.col.supplier"),
      render: (r) => <span className="font-medium text-ink">{r.supplier}</span>,
      sortValue: (r) => r.supplier,
    },
    {
      key: "receipts",
      header: t("reports.col.receipts"),
      width: 110,
      align: "right",
      render: (r) => fmtNumber(r.receipts),
      sortValue: (r) => r.receipts,
    },
    {
      key: "weight",
      header: t("reports.col.weight"),
      width: 120,
      align: "right",
      render: (r) => fmtWeight(r.weight),
      sortValue: (r) => r.weight,
    },
    {
      key: "cost",
      header: t("reports.col.cost"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.cost)}</span>,
      sortValue: (r) => r.cost,
    },
    {
      key: "paid",
      header: t("reports.col.paid"),
      align: "right",
      render: (r) => fmtMoney(r.paid),
      sortValue: (r) => r.paid,
    },
    {
      key: "debt",
      header: t("reports.col.debt"),
      align: "right",
      render: (r) => <span className={r.debt > 0 ? "font-semibold text-rose-600" : "text-stone-400"}>{fmtMoney(r.debt)}</span>,
      sortValue: (r) => r.debt,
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
            key: "suppliers",
            label: t("reports.kpi.suppliers"),
            value: fmtNumber(total.suppliers),
            hint: t("reports.suppliers.kpi.countHint", { count: total.receipts }),
            icon: Handshake,
            tone: "gold",
          },
          { key: "cost", label: t("reports.kpi.cost"), value: `${fmtMoney(total.cost)} đ`, icon: PackagePlus },
          { key: "paid", label: t("reports.kpi.paid"), value: `${fmtMoney(total.paid)} đ`, icon: Wallet },
          {
            key: "debt",
            label: t("reports.kpi.debt"),
            value: `${fmtMoney(total.debt)} đ`,
            icon: Wallet,
            tone: total.debt > 0 ? "negative" : "positive",
          },
        ]}
      />

      <ChartCard title={t("reports.suppliers.chart")} description={t("reports.suppliers.chartDesc")}>
        {allRows.length === 0 ? (
          <EmptyChart icon={Handshake} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <RankBars
            items={allRows.slice(0, 6).map((r) => ({
              id: r.id,
              label: r.supplier,
              value: r.cost,
              hint: t("reports.suppliers.rankHint", { count: r.receipts }),
            }))}
            format={(n) => `${fmtMoney(n)} đ`}
          />
        )}
      </ChartCard>

      <TableCard
        title={t("reports.suppliers.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[420px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.suppliers.search")}
            className="h-8! max-w-[260px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "cost", dir: "desc" }}
          footer={{
            label: t("reports.total"),
            values: {
              receipts: fmtNumber(total.receipts),
              weight: fmtWeight(total.weight),
              cost: fmtMoney(total.cost),
              paid: fmtMoney(total.paid),
              debt: fmtMoney(total.debt),
            },
          }}
          empty={{
            icon: <Handshake size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
