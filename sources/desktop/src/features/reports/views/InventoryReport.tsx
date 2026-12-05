import { useMemo, useState } from "react";
import { Boxes, Coins, Gem, Scale } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import SearchBox from "../../../components/ui/SearchBox";
import ChartCard from "../../overview/components/ChartCard";
import EmptyChart from "../../overview/components/EmptyChart";
import RankBars from "../../overview/components/RankBars";
import { productGroupsApi, productsApi } from "../../products/actions/catalog";
import { fold } from "../../products/lib/catalog";
import type { Product, ProductGroup } from "../../products/lib/types";
import { fmtExact, fmtNumber, fmtWeight } from "../../sales/lib/format";
import KpiTiles from "../components/KpiTiles";
import ReportStatus from "../components/ReportStatus";
import TableCard from "../components/TableCard";
import type { LiveReportProps } from "../lib/types";
import { useAsyncData } from "../lib/useAsyncData";

interface Row {
  id: string;
  group: string;
  code: string;
  items: number;
  goldWeight: number;
  totalWeight: number;
  capital: number;
  share: number;
}

interface Data {
  products: Product[];
  groups: ProductGroup[];
}

const EMPTY: Data = { products: [], groups: [] };

/** Tiền vốn của một món: ưu tiên "tiền vốn" server tính, không có thì cộng các khoản chi phí. */
const itemCost = (p: Product) =>
  p.capitalCost > 0 ? p.capitalCost : p.purchasePrice + p.costLaborFee + p.costStoneFee;

/** Tồn kho hiện tại gom theo nhóm hàng: số món, trọng lượng vàng và tiền vốn. */
export default function InventoryReport({ branchId, refreshKey }: LiveReportProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const state = useAsyncData<Data>(
    EMPTY,
    async () => {
      const [products, groups] = await Promise.all([
        productsApi.list({ branchId, status: "IN_STOCK" }),
        productGroupsApi.list(),
      ]);
      return { products, groups };
    },
    [branchId, refreshKey],
  );
  const { products, groups } = state.data;

  const { allRows, totals } = useMemo(() => {
    const groupOf = new Map(groups.map((g) => [g.id, g]));
    const map = new Map<string, Row>();
    for (const p of products) {
      const g = groupOf.get(p.groupId);
      const row = map.get(p.groupId) ?? {
        id: p.groupId,
        group: g?.name ?? "—",
        code: g?.code ?? "",
        items: 0,
        goldWeight: 0,
        totalWeight: 0,
        capital: 0,
        share: 0,
      };
      row.items += 1;
      row.goldWeight += p.goldWeight;
      row.totalWeight += p.totalWeight;
      row.capital += itemCost(p);
      map.set(p.groupId, row);
    }
    const rows = [...map.values()].sort((a, b) => b.goldWeight - a.goldWeight);
    const total = rows.reduce(
      (acc, r) => ({
        items: acc.items + r.items,
        goldWeight: acc.goldWeight + r.goldWeight,
        totalWeight: acc.totalWeight + r.totalWeight,
        capital: acc.capital + r.capital,
      }),
      { items: 0, goldWeight: 0, totalWeight: 0, capital: 0 },
    );
    const withShare = rows.map((r) => ({ ...r, share: total.goldWeight > 0 ? (r.goldWeight / total.goldWeight) * 100 : 0 }));
    return { allRows: withShare, totals: total };
  }, [products, groups]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return q ? allRows.filter((r) => fold(`${r.group} ${r.code}`).includes(q)) : allRows;
  }, [allRows, query]);

  if (state.status !== "ready") return <ReportStatus status={state.status} error={state.error} onRetry={state.reload} />;

  const columns: Column<Row>[] = [
    {
      key: "group",
      header: t("reports.col.group"),
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{r.group}</p>
          {r.code && <p className="truncate text-[11px] text-stone-400">{r.code}</p>}
        </div>
      ),
      title: (r) => [r.group, r.code].filter(Boolean).join(" · "),
      sortValue: (r) => r.group,
    },
    {
      key: "items",
      header: t("reports.col.items"),
      width: 110,
      align: "right",
      render: (r) => fmtNumber(r.items),
      sortValue: (r) => r.items,
    },
    {
      key: "goldWeight",
      header: t("reports.col.weight"),
      width: 140,
      align: "right",
      render: (r) => <span className="font-semibold text-gold-deep">{fmtWeight(r.goldWeight)}</span>,
      sortValue: (r) => r.goldWeight,
    },
    {
      key: "totalWeight",
      header: t("reports.col.totalWeight"),
      width: 140,
      align: "right",
      render: (r) => fmtWeight(r.totalWeight),
      sortValue: (r) => r.totalWeight,
    },
    {
      key: "capital",
      header: t("reports.col.capital"),
      align: "right",
      render: (r) => <span className="font-semibold text-ink">{fmtExact(r.capital)}</span>,
      sortValue: (r) => r.capital,
    },
    {
      key: "share",
      header: t("reports.col.share"),
      width: 110,
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-2">
          <span className="h-1.5 w-16 overflow-hidden rounded-full bg-ivory">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, r.share)}%` }} />
          </span>
          <span className="w-12 text-right text-[11px] text-stone-500 tabular-nums">{r.share.toFixed(1)}%</span>
        </div>
      ),
      sortValue: (r) => r.share,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <KpiTiles
        items={[
          {
            key: "items",
            label: t("reports.kpi.items"),
            value: fmtNumber(totals.items),
            hint: t("reports.inventory.kpi.itemsHint", { count: allRows.length }),
            icon: Boxes,
            tone: "gold",
          },
          {
            key: "goldWeight",
            label: t("reports.kpi.weight"),
            value: fmtWeight(totals.goldWeight),
            hint: t("stock.unit.chi"),
            icon: Gem,
          },
          {
            key: "totalWeight",
            label: t("reports.kpi.totalWeight"),
            value: fmtWeight(totals.totalWeight),
            hint: t("stock.unit.chi"),
            icon: Scale,
          },
          {
            key: "capital",
            label: t("reports.kpi.capital"),
            value: `${fmtExact(totals.capital)} đ`,
            hint: t("reports.inventory.kpi.capitalHint"),
            icon: Coins,
          },
        ]}
      />

      <ChartCard title={t("reports.inventory.chart")} description={t("reports.inventory.chartDesc")}>
        {allRows.length === 0 ? (
          <EmptyChart icon={Boxes} title={t("reports.noData")} description={t("reports.noDataDesc")} />
        ) : (
          <RankBars
            items={allRows.slice(0, 8).map((r) => ({
              id: r.id,
              label: r.group,
              value: r.goldWeight,
              hint: t("reports.inventory.rankHint", { count: r.items }),
            }))}
            format={(n) => `${fmtWeight(n)} ${t("stock.unit.chi")}`}
          />
        )}
      </ChartCard>

      <TableCard
        title={t("reports.inventory.table")}
        subtitle={t("reports.rows", { count: rows.length })}
        className="min-h-[420px] flex-1"
        actions={
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder={t("reports.inventory.search")}
            className="h-8! max-w-[260px]"
          />
        }
      >
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          defaultSort={{ key: "goldWeight", dir: "desc" }}
          footer={{
            label: t("reports.total"),
            values: {
              items: fmtNumber(totals.items),
              goldWeight: fmtWeight(totals.goldWeight),
              totalWeight: fmtWeight(totals.totalWeight),
              capital: fmtExact(totals.capital),
              share: "100%",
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
