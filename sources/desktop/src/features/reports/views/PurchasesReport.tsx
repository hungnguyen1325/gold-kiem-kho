import { useMemo, useState } from "react";
import { ArrowDownRight, Handshake, PackagePlus, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import ChartCard from "../../overview/components/ChartCard";
import ColumnChart from "../../overview/components/ColumnChart";
import EmptyChart from "../../overview/components/EmptyChart";
import { fmtCompact, fmtDay } from "../../overview/lib/format";
import { suppliersApi } from "../../partners/actions/partners";
import type { Supplier } from "../../partners/lib/types";
import { fmtTransactionDate, fold } from "../../products/lib/catalog";
import { fetchReceipts } from "../../receipts/actions/receipts";
import type { Receipt } from "../../receipts/lib/types";
import { fmtMoney, fmtNumber, fmtWeight } from "../../sales/lib/format";
import { fetchWarehouses } from "../../warehouses/actions/warehouses";
import type { Warehouse } from "../../warehouses/lib/types";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import { dayAxis } from "../lib/period";
import type { ReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Data {
  receipts: Receipt[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
}

const EMPTY: Data = { receipts: [], suppliers: [], warehouses: [] };

/** Nhập hàng: từng phiếu nhập, tiền hàng, trọng lượng và công nợ nhà cung cấp. */
export default function PurchasesReport({ branchId, period, refreshKey }: ReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useAsyncData<Data>(
    EMPTY,
    async () => {
      const [receipts, suppliers, warehouses] = await Promise.all([
        fetchReceipts({ branchId, from: period.from, to: period.to }),
        suppliersApi.list(),
        fetchWarehouses(),
      ]);
      return { receipts, suppliers, warehouses };
    },
    [branchId, period.from, period.to, refreshKey],
  );
  const { receipts, suppliers, warehouses } = state.data;

  const supplierName = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers]);
  const warehouseName = useMemo(() => new Map(warehouses.map((w) => [w.id, w.name])), [warehouses]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return receipts;
    return receipts.filter((r) =>
      [r.receiptNo, supplierName.get(r.supplierId ?? "") ?? "", warehouseName.get(r.warehouseId) ?? "", r.note ?? ""].some(
        (s) => fold(s).includes(q),
      ),
    );
  }, [receipts, query, supplierName, warehouseName]);

  const total = useMemo(
    () => ({
      receipts: rows.length,
      items: rows.reduce((s, r) => s + r.lineCount, 0),
      weight: rows.reduce((s, r) => s + r.goldWeight, 0),
      cost: rows.reduce((s, r) => s + r.totalCost, 0),
      paid: rows.reduce((s, r) => s + r.cashPaidCost + r.transferPaidCost, 0),
      debt: rows.reduce((s, r) => s + r.debt, 0),
    }),
    [rows],
  );

  const chartData = useMemo(() => {
    const axis = dayAxis(period, receipts.map((r) => r.receiptDate));
    const byDate = new Map<string, { value: number; count: number }>();
    for (const r of receipts) {
      const cell = byDate.get(r.receiptDate) ?? { value: 0, count: 0 };
      cell.value += r.totalCost;
      cell.count += 1;
      byDate.set(r.receiptDate, cell);
    }
    return axis.map((date) => ({
      label: fmtDay(date),
      value: byDate.get(date)?.value ?? 0,
      hint: t("reports.purchases.chartHint", { count: byDate.get(date)?.count ?? 0 }),
    }));
  }, [receipts, period, t]);

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Receipt>[] = [
    {
      key: "receiptNo",
      header: t("reports.col.receiptNo"),
      width: 130,
      render: (r) => <span className="font-semibold tracking-wide text-ink tabular-nums">{r.receiptNo}</span>,
      sortValue: (r) => r.receiptNo,
    },
    {
      key: "date",
      header: t("reports.col.date"),
      width: 180,
      render: (r) => fmtTransactionDate(r.receiptDate, r.transactionTime),
      sortValue: (r) => r.receiptDate,
    },
    {
      key: "supplier",
      header: t("reports.col.supplier"),
      render: (r) => (
        <span className="block truncate text-ink">{supplierName.get(r.supplierId ?? "") ?? t("reports.noSupplier")}</span>
      ),
      sortValue: (r) => supplierName.get(r.supplierId ?? "") ?? "",
    },
    {
      key: "warehouse",
      header: t("reports.col.warehouse"),
      width: 130,
      render: (r) => <span className="text-stone-600">{warehouseName.get(r.warehouseId) ?? "—"}</span>,
      sortValue: (r) => warehouseName.get(r.warehouseId) ?? "",
    },
    {
      key: "items",
      header: t("reports.col.items"),
      width: 180,
      align: "right",
      render: (r) => fmtNumber(r.lineCount),
      sortValue: (r) => r.lineCount,
    },
    {
      key: "weight",
      header: t("reports.col.weight"),
      width: 120,
      align: "right",
      render: (r) => <span className="font-semibold">{fmtWeight(r.goldWeight)}</span>,
      sortValue: (r) => r.goldWeight,
    },
    {
      key: "cost",
      header: t("reports.col.cost"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtMoney(r.totalCost)}</span>,
      sortValue: (r) => r.totalCost,
    },
    {
      key: "paid",
      header: t("reports.col.paid"),
      align: "right",
      render: (r) => fmtMoney(r.cashPaidCost + r.transferPaidCost),
      sortValue: (r) => r.cashPaidCost + r.transferPaidCost,
    },
    {
      key: "debt",
      header: t("reports.col.debt"),
      align: "right",
      render: (r) => <span className={r.debt > 0 ? "font-semibold text-rose-600" : "text-stone-400"}>{fmtMoney(r.debt)}</span>,
      sortValue: (r) => r.debt,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "receipts",
            label: t("reports.kpi.receipts"),
            value: fmtNumber(total.receipts),
            hint: t("reports.purchases.kpi.countHint", { count: total.items }),
            icon: PackagePlus,
            tone: "gold",
          },
          {
            key: "cost",
            label: t("reports.kpi.cost"),
            value: `${fmtMoney(total.cost)} đ`,
            hint: t("reports.purchases.kpi.paidHint", { value: `${fmtMoney(total.paid)} đ` }),
            icon: Wallet,
          },
          {
            key: "weight",
            label: t("reports.kpi.weight"),
            value: fmtWeight(total.weight),
            hint: t("stock.unit.chi"),
            icon: ArrowDownRight,
          },
          {
            key: "debt",
            label: t("reports.kpi.debt"),
            value: `${fmtMoney(total.debt)} đ`,
            hint: t("reports.purchases.kpi.debtHint"),
            icon: Handshake,
            tone: total.debt > 0 ? "negative" : "positive",
          },
        ]}
      />

      <ChartCard title={t("reports.purchases.chart")} description={t("reports.purchases.chartDesc")}>
        {chartData.length === 0 ? (
          <EmptyChart icon={PackagePlus} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <ColumnChart data={chartData} format={fmtCompact} seriesName={t("reports.col.cost")} />
        )}
      </ChartCard>

      <TableCard
        title={t("reports.purchases.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[480px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.purchases.search")}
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
              items: fmtNumber(total.items),
              weight: fmtWeight(total.weight),
              cost: fmtMoney(total.cost),
              paid: fmtMoney(total.paid),
              debt: fmtMoney(total.debt),
            },
          }}
          empty={{
            icon: <PackagePlus size={24} />,
            title: t("reports.noData"),
            description: t("reports.noDataDesc"),
          }}
        />
      </TableCard>
    </div>
  );
}
