import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Boxes, Coins, Gem, Layers, Loader2, RefreshCw, Scale } from "lucide-react";
import { useTranslation } from "react-i18next";
import ComboInput, { type ComboOption } from "../../components/ui/ComboInput";
import PageStatus from "../../components/ui/PageStatus";
import { useToast } from "../../components/ui/Toast";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType } from "../priceList/lib/types";
import { productGroupsApi, productsApi, unitsApi } from "../products/actions/catalog";
import { flatTree, fmtDate, matches } from "../products/lib/catalog";
import type { Product, ProductGroup, Unit } from "../products/lib/types";
import { card, inputBase } from "../sales/components/ui";
import { fmtExact, fmtMoney, fmtWeight } from "../sales/lib/format";
import { fetchWarehouses } from "../warehouses/actions/warehouses";
import type { Warehouse } from "../warehouses/lib/types";

/** Gom hàng tồn theo kho, nhóm hàng hoặc tuổi vàng. */
type By = "warehouse" | "group" | "goldType";

interface Bucket {
  id: string;
  name: string;
  hint?: string;
  count: number;
  totalWeight: number;
  goldWeight: number;
  capital: number;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

function bucketize(items: Product[], key: (p: Product) => string, label: (id: string) => { name: string; hint?: string }): Bucket[] {
  const map = new Map<string, Bucket>();
  for (const p of items) {
    const id = key(p);
    const b = map.get(id) ?? { id, ...label(id), count: 0, totalWeight: 0, goldWeight: 0, capital: 0 };
    b.count += 1;
    b.totalWeight = round4(b.totalWeight + p.totalWeight);
    b.goldWeight = round4(b.goldWeight + p.goldWeight);
    b.capital = Math.round((b.capital + p.capitalCost) * 1e6) / 1e6;
    map.set(id, b);
  }
  return [...map.values()].sort((a, b) => b.goldWeight - a.goldWeight);
}

/**
 * Tồn kho: các món đang ở trạng thái "Trong kho" của chi nhánh đang chọn trên header.
 *   [Số món] [Tổng TL] [TL vàng] [Tiền vốn]                                  (thẻ tổng, theo bộ lọc)
 *   ┌ Gom theo: Kho | Nhóm | Tuổi ┐ ┌ Hàng tồn · lọc kho / nhóm / tuổi / từ khóa ───────────────┐
 *   │ tên · số món · TL · vốn     │ │ mã · mã vạch · tên · nhóm · tuổi · kho · TL · vốn · ngày nhập │
 *   └ tổng ───────────────────────┘ └ tổng ─────────────────────────────────────────────────────┘
 * Bấm một dòng bên trái để lọc danh sách bên phải theo dòng đó.
 */
export default function Stock() {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();
  const branchId = headerBranch?.id ?? null;

  const [items, setItems] = useState<Product[]>([]);
  const [groups, setGroups] = useState<ProductGroup[]>([]);
  const [goldTypes, setGoldTypes] = useState<GoldType[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const [by, setBy] = useState<By>("warehouse");
  const [warehouseId, setWarehouseId] = useState<string | null>("");
  const [groupId, setGroupId] = useState<string | null>("");
  const [goldTypeId, setGoldTypeId] = useState<string | null>("");
  const [query, setQuery] = useState("");

  const loaded = useRef(false);
  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [p, g, gt, u, w] = await Promise.all([
        productsApi.list({ branchId, status: "IN_STOCK" }),
        productGroupsApi.list(),
        goldTypesApi.list(),
        unitsApi.list(),
        fetchWarehouses(),
      ]);
      setItems(p);
      setGroups(g);
      setGoldTypes(gt);
      setUnits(u);
      setWarehouses(w);
      loaded.current = true;
      setStatus("ready");
    } catch (err) {
      if (loaded.current) toast.error(errorText(err, t));
      else {
        setLoadError(errorText(err, t));
        setStatus("error");
      }
    } finally {
      setRefreshing(false);
    }
  }, [branchId, t, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  // Nhóm chọn ở bộ lọc gồm cả các nhóm con.
  const groupIds = useMemo(() => {
    if (!groupId) return null;
    const ids = new Set([groupId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const g of groups) if (g.parentId && ids.has(g.parentId) && !ids.has(g.id)) (ids.add(g.id), (grew = true));
    }
    return ids;
  }, [groupId, groups]);

  const shown = useMemo(
    () =>
      items.filter(
        (p) =>
          (!warehouseId || p.warehouseId === warehouseId) &&
          (!groupIds || groupIds.has(p.groupId)) &&
          (!goldTypeId || p.goldTypeId === goldTypeId) &&
          matches(p, query),
      ),
    [items, warehouseId, groupIds, goldTypeId, query],
  );

  const nameOf = useMemo(() => {
    const w = new Map(warehouses.map((x) => [x.id, x]));
    const g = new Map(groups.map((x) => [x.id, x]));
    const gt = new Map(goldTypes.map((x) => [x.id, x]));
    const u = new Map(units.map((x) => [x.id, x]));
    const b = new Map(branches.map((x) => [x.id, x]));
    return { w, g, gt, u, b };
  }, [warehouses, groups, goldTypes, units, branches]);

  const buckets = useMemo(() => {
    if (by === "warehouse")
      return bucketize(shown, (p) => p.warehouseId ?? "", (id) => {
        const w = nameOf.w.get(id);
        return { name: w?.name ?? t("stock.noWarehouse"), hint: branchId ? w?.code : nameOf.b.get(w?.branchId ?? "")?.name };
      });
    if (by === "group") return bucketize(shown, (p) => p.groupId, (id) => ({ name: nameOf.g.get(id)?.name ?? "—", hint: nameOf.g.get(id)?.code }));
    return bucketize(shown, (p) => p.goldTypeId, (id) => ({ name: nameOf.gt.get(id)?.name ?? "—", hint: nameOf.gt.get(id)?.code }));
  }, [by, shown, nameOf, branchId, t]);

  const sum = useMemo(
    () => ({
      count: shown.length,
      totalWeight: round4(shown.reduce((s, p) => s + p.totalWeight, 0)),
      stoneWeight: round4(shown.reduce((s, p) => s + p.stoneWeight, 0)),
      goldWeight: round4(shown.reduce((s, p) => s + p.goldWeight, 0)),
      capital: Math.round(shown.reduce((s, p) => s + p.capitalCost, 0) * 1e6) / 1e6,
    }),
    [shown],
  );

  // Dòng bên trái đang trùng bộ lọc tương ứng: tô đậm; bấm lại thì bỏ lọc.
  const activeBucket = by === "warehouse" ? warehouseId : by === "group" ? groupId : goldTypeId;
  const pickBucket = (id: string) => {
    const next = activeBucket === id ? "" : id;
    if (by === "warehouse") setWarehouseId(next);
    else if (by === "group") setGroupId(next);
    else setGoldTypeId(next);
  };

  const storeOptions = useMemo<ComboOption[]>(
    () =>
      warehouses
        .filter((w) => !branchId || w.branchId === branchId)
        .map((w) => ({ id: w.id, label: w.name, hint: branchId ? w.code : nameOf.b.get(w.branchId)?.name })),
    [warehouses, branchId, nameOf],
  );
  const groupOptions = useMemo<ComboOption[]>(() => flatTree(groups).map(({ group: g }) => ({ id: g.id, label: g.name, hint: g.code })), [groups]);
  const typeOptions = useMemo<ComboOption[]>(() => goldTypes.map((g) => ({ id: g.id, label: g.name, hint: g.code })), [goldTypes]);

  if (status !== "ready") return <PageStatus status={status} error={loadError} onRetry={() => void load()} />;

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 whitespace-nowrap last:border-r-0";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 whitespace-nowrap font-semibold text-ink last:border-r-0";
  const num = "text-right tabular-nums";
  const filler = (span: number) => (
    <tr aria-hidden className="h-full">
      <td colSpan={span} className="p-0" />
    </tr>
  );

  return (
    <div className="flex h-full min-h-[600px] min-w-[1180px] flex-col gap-2.5 p-2.5">
      {/* 1 · số tổng */}
      <div className="flex shrink-0 items-stretch gap-2.5">
        <Tile icon={<Boxes size={18} />} label={t("stock.tile.count")} value={String(sum.count)} />
        <Tile icon={<Scale size={18} />} label={t("stock.tile.totalWeight")} value={fmtWeight(sum.totalWeight)} unit={t("stock.unit.chi")} />
        <Tile icon={<Gem size={18} />} label={t("stock.tile.goldWeight")} value={fmtWeight(sum.goldWeight)} unit={t("stock.unit.chi")} strong />
        <Tile icon={<Coins size={18} />} label={t("stock.tile.capital")} value={fmtExact(sum.capital)} unit="đ" />
        <div className={`${card} flex flex-col justify-center gap-1 px-4`}>
          <span className="text-[11px] text-stone-500">{branchId ? headerBranch?.name : t("stock.allBranches")}</span>
          <button
            type="button"
            onClick={() => void load()}
            disabled={refreshing}
            className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm font-medium text-stone-600 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-60"
          >
            {refreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {t("stock.refresh")}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-2.5">
        {/* 2 · gom nhóm */}
        <section className={`${card} flex w-[400px] shrink-0 flex-col overflow-hidden`}>
          <div className="flex h-10 shrink-0 items-center gap-2 border-b border-line px-3">
            <Layers size={15} className="text-gold-deep" />
            <h2 className="text-sm font-semibold text-ink">{t("stock.by")}</h2>
            <span className="flex-1" />
            <div role="group" className="flex rounded-md bg-ivory p-0.5 text-xs font-semibold">
              {(["warehouse", "group", "goldType"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={by === k}
                  onClick={() => setBy(k)}
                  className={`rounded px-2.5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${by === k ? "bg-ink text-paper" : "text-stone-500 hover:text-ink"}`}
                >
                  {t(`stock.by.${k}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="h-full w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className={`${th} text-left`}>{t(`stock.by.${by}`)}</th>
                  <th className={`${th} text-right`}>{t("stock.col.count")}</th>
                  <th className={`${th} text-right`}>{t("products.col.gold")}</th>
                  <th className={`${th} text-right`}>{t("products.col.capital")}</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b) => {
                  const on = activeBucket === b.id;
                  return (
                    <tr key={b.id} onClick={() => pickBucket(b.id)} aria-selected={on} className={`cursor-pointer ${on ? "bg-gold/20" : "hover:bg-gold/5"}`}>
                      <td className={`${td} max-w-[170px]`}>
                        <span className="block truncate font-medium text-ink" title={b.name}>
                          {b.name}
                        </span>
                        {b.hint && <span className="block truncate text-[11px] text-stone-400">{b.hint}</span>}
                      </td>
                      <td className={`${td} ${num}`}>{b.count}</td>
                      <td className={`${td} ${num} font-semibold`}>{fmtWeight(b.goldWeight)}</td>
                      <td className={`${td} ${num}`}>{fmtMoney(b.capital)}</td>
                    </tr>
                  );
                })}
                {filler(4)}
              </tbody>
              <tfoot>
                <tr>
                  <td className={foot}>{t("stock.total")}</td>
                  <td className={`${foot} ${num}`}>{sum.count}</td>
                  <td className={`${foot} ${num} text-gold-deep`}>{fmtWeight(sum.goldWeight)}</td>
                  <td className={`${foot} ${num}`}>{fmtMoney(sum.capital)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* 3 · từng món */}
        <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`}>
          <div className="flex shrink-0 flex-wrap items-end gap-2 border-b border-line px-3 py-2">
            <Filter label={t("receipts.doc.warehouse")}>
              <ComboInput label={t("receipts.doc.warehouse")} options={storeOptions} value={warehouseId} onChange={setWarehouseId} placeholder={t("receipts.search.any")} />
            </Filter>
            <Filter label={t("products.col.group")}>
              <ComboInput label={t("products.col.group")} options={groupOptions} value={groupId} onChange={setGroupId} placeholder={t("receipts.search.any")} />
            </Filter>
            <Filter label={t("products.col.karat")} narrow>
              <ComboInput label={t("products.col.karat")} options={typeOptions} value={goldTypeId} onChange={setGoldTypeId} placeholder={t("receipts.search.any")} />
            </Filter>
            <Filter label={t("receipts.search.product")}>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("stock.queryHint")} className={`${inputBase} h-8!`} />
            </Filter>
            <span className="flex-1" />
            <span className="pb-1.5 text-xs text-stone-500">{t("stock.count", { count: shown.length, total: items.length })}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
            {shown.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-stone-500">{items.length ? t("stock.noMatch") : t("stock.empty")}</p>
            ) : (
              <table className="h-full w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className={`${th} w-10 text-center`}>#</th>
                    <th className={`${th} text-left`}>{t("products.col.code")}</th>
                    <th className={`${th} text-left`}>{t("products.col.barcode")}</th>
                    <th className={`${th} min-w-[200px] text-left`}>{t("products.col.name")}</th>
                    <th className={`${th} text-left`}>{t("products.col.group")}</th>
                    <th className={`${th} text-left`}>{t("products.col.karat")}</th>
                    <th className={`${th} text-left`}>{t("receipts.doc.warehouse")}</th>
                    <th className={`${th} text-left`}>{t("products.col.unit")}</th>
                    <th className={`${th} text-right`}>{t("products.col.total")}</th>
                    <th className={`${th} text-right`}>{t("products.col.stone")}</th>
                    <th className={`${th} text-right`}>{t("products.col.gold")}</th>
                    <th className={`${th} text-right`}>{t("products.col.labor")}</th>
                    <th className={`${th} text-right`}>{t("products.col.capital")}</th>
                    <th className={`${th} text-right`}>{t("products.col.price")}</th>
                    <th className={`${th} text-left`}>{t("stock.col.since")}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p, i) => (
                    <tr key={p.id} className={i % 2 ? "bg-ivory/30" : "bg-white"}>
                      <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                      <td className={`${td} font-semibold tracking-wide tabular-nums`}>{p.code}</td>
                      <td className={`${td} tabular-nums`}>{p.barcode}</td>
                      <td className={`${td} max-w-[280px] truncate font-medium text-ink`} title={p.name}>
                        {p.name}
                      </td>
                      <td className={`${td} max-w-[180px] truncate text-stone-600`}>{nameOf.g.get(p.groupId)?.name ?? "—"}</td>
                      <td className={`${td} font-semibold text-gold-deep`}>{nameOf.gt.get(p.goldTypeId)?.code ?? "—"}</td>
                      <td className={`${td} text-stone-600`}>{(p.warehouseId && nameOf.w.get(p.warehouseId)?.name) || "—"}</td>
                      <td className={`${td} text-stone-600`}>{nameOf.u.get(p.unitId)?.name ?? "—"}</td>
                      <td className={`${td} ${num}`}>{fmtWeight(p.totalWeight)}</td>
                      <td className={`${td} ${num} text-stone-500`}>{p.stoneWeight ? fmtWeight(p.stoneWeight) : ""}</td>
                      <td className={`${td} ${num} font-semibold`}>{fmtWeight(p.goldWeight)}</td>
                      <td className={`${td} ${num}`}>{p.laborFee ? fmtMoney(p.laborFee) : ""}</td>
                      <td className={`${td} ${num}`}>{fmtExact(p.capitalCost)}</td>
                      <td className={`${td} ${num}`}>{p.sellPrice ? fmtMoney(p.sellPrice) : ""}</td>
                      <td className={`${td} text-stone-500 tabular-nums`}>{fmtDate(p.createdAt)}</td>
                    </tr>
                  ))}
                  {filler(15)}
                </tbody>
                <tfoot>
                  <tr>
                    <td className={foot} colSpan={8}>
                      {t("stock.totalItems", { count: sum.count })}
                    </td>
                    <td className={`${foot} ${num}`}>{fmtWeight(sum.totalWeight)}</td>
                    <td className={`${foot} ${num} text-stone-500`}>{fmtWeight(sum.stoneWeight)}</td>
                    <td className={`${foot} ${num} text-gold-deep`}>{fmtWeight(sum.goldWeight)}</td>
                    <td className={foot} />
                    <td className={`${foot} ${num}`}>{fmtExact(sum.capital)}</td>
                    <td className={foot} colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Tile({ icon, label, value, unit, strong }: { icon: ReactNode; label: string; value: string; unit?: string; strong?: boolean }) {
  return (
    <div className={`${card} flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 ${strong ? "border-gold/50 bg-gold/[0.06]" : ""}`}>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${strong ? "bg-gold/25 text-gold-deep" : "bg-ivory text-stone-500"}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-stone-500 uppercase">{label}</p>
        <p className="truncate text-xl leading-tight font-bold text-ink tabular-nums">
          {value}
          {unit && <span className="ml-1 text-sm font-medium text-stone-400">{unit}</span>}
        </p>
      </div>
    </div>
  );
}

function Filter({ label, narrow, children }: { label: string; narrow?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-0.5 ${narrow ? "w-[130px]" : "w-[210px]"}`}>
      <span className="text-[11px] font-medium text-stone-500">{label}</span>
      {children}
    </label>
  );
}
