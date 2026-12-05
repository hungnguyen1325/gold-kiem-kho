import { useEffect, useMemo, useRef } from "react";
import type { TFunction } from "i18next";
import { PackageSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Column } from "../../../components/ui/DataTable";
import useRowWindow, { SpacerRow } from "../../../components/ui/useRowWindow";
import type { Cell } from "../../../libs/excel";
import type { TranslationKeys } from "../../../libs/i18n";
import { fmtExact, fmtMoney, fmtWeight } from "../../sales/lib/format";
import type { GoldType } from "../../priceList/lib/types";
import { fmtDate, fmtDateTime } from "../lib/catalog";
import type { Product, ProductGroup, ProductStatus, Unit } from "../lib/types";

interface ProductTableProps {
  rows: Product[];
  groups: ProductGroup[];
  goldTypes: GoldType[];
  units: Unit[];
  checked: Set<string>;
  onCheck: (id: string) => void;
  onCheckAll: (on: boolean) => void;
  activeId: string | null;
  onActivate: (id: string) => void;
  /** Double-click / Enter: open the product. */
  onOpen: (id: string) => void;
}

/** Status colors, used by the status filter and the edit dialog (the table has no status column). */
export const STATUS: Record<ProductStatus, { dot: string; pill: string }> = {
  DRAFT: { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 ring-amber-200" },
  IN_STOCK: { dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  SOLD: { dot: "bg-stone-400", pill: "bg-stone-100 text-stone-500 ring-stone-200" },
  ISSUED: { dot: "bg-sky-500", pill: "bg-sky-50 text-sky-700 ring-sky-200" },
};

/** Columns in order, as in the legacy grid. `w` in px; the name takes what is left. */
const COLS: { key: string; label: TranslationKeys; w?: number; align: "left" | "center" | "right" }[] = [
  { key: "code", label: "products.col.code", w: 132, align: "left" },
  { key: "barcode", label: "products.col.barcode", w: 132, align: "left" },
  { key: "name", label: "products.col.name", align: "left" },
  { key: "group", label: "products.col.group", w: 124, align: "left" },
  { key: "unit", label: "products.col.unit", w: 66, align: "left" },
  { key: "karat", label: "products.col.karat", w: 64, align: "center" },
  { key: "gold", label: "products.col.gold", w: 88, align: "right" },
  { key: "stone", label: "products.col.stone", w: 78, align: "right" },
  { key: "total", label: "products.col.total", w: 88, align: "right" },
  { key: "labor", label: "products.col.labor", w: 104, align: "right" },
  { key: "stoneFee", label: "products.col.stoneFee", w: 96, align: "right" },
  { key: "cost", label: "products.col.cost", w: 124, align: "right" },
  { key: "capital", label: "products.col.capital", w: 124, align: "right" },
  { key: "price", label: "products.col.price", w: 124, align: "right" },
  { key: "createdBy", label: "products.col.createdBy", w: 120, align: "left" },
  { key: "updatedBy", label: "products.col.updatedBy", w: 120, align: "left" },
  { key: "created", label: "products.col.created", w: 104, align: "center" },
  { key: "updated", label: "products.col.updated", w: 104, align: "center" },
];
const ALIGN = { left: "text-left", center: "text-center", right: "text-right tabular-nums" };

/** Cột khi xuất Excel: đúng thứ tự bảng; trọng lượng (chỉ) và tiền để dạng số. */
export function productExcelColumns(t: TFunction, groups: ProductGroup[], units: Unit[], goldTypes: GoldType[]): Column<Product>[] {
  const group = new Map(groups.map((g) => [g.id, g.name]));
  const unit = new Map(units.map((u) => [u.id, u.name]));
  const karat = new Map(goldTypes.map((g) => [g.id, g.code]));
  const value: Record<string, (p: Product) => Cell> = {
    code: (p) => p.code,
    barcode: (p) => p.barcode,
    name: (p) => p.name,
    group: (p) => group.get(p.groupId),
    unit: (p) => unit.get(p.unitId),
    karat: (p) => karat.get(p.goldTypeId),
    gold: (p) => p.goldWeight,
    stone: (p) => p.stoneWeight,
    total: (p) => p.totalWeight,
    labor: (p) => p.laborFee,
    stoneFee: (p) => p.stoneFee,
    cost: (p) => p.purchasePrice,
    capital: (p) => p.capitalCost,
    price: (p) => p.sellPrice,
    createdBy: (p) => p.createdBy,
    updatedBy: (p) => p.updatedBy,
    created: (p) => fmtDate(p.createdAt),
    updated: (p) => fmtDate(p.updatedAt),
  };
  return COLS.map((c) => ({ key: c.key, header: t(c.label), render: () => null, excel: value[c.key] }));
}

// Ruled like a sheet: a line between every column (none after the last). One line of text per row.
const grid = "border-r border-line/70 last:border-r-0";
const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-2 text-[11px] leading-tight font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
const td = `truncate border-b border-line/60 px-2 ${grid}`;
const foot = "sticky bottom-0 z-10 border-t border-r border-line bg-ivory px-2 py-2 text-[13px] font-semibold whitespace-nowrap text-ink tabular-nums last:border-r-0";

/** "Danh mục hàng hóa": one compact row per piece. Weights in chỉ, money in đồng. Scrolls both ways. */
export default function ProductTable({ rows, groups, goldTypes, units, checked, onCheck, onCheckAll, activeId, onActivate, onOpen }: ProductTableProps) {
  const { t } = useTranslation();
  const all = rows.length > 0 && rows.every((r) => checked.has(r.id));
  const some = !all && rows.some((r) => checked.has(r.id));
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = some;
  }, [some]);

  const sum = (f: (p: Product) => number) => rows.reduce((s, p) => s + f(p), 0);
  const names = useMemo(
    () => ({
      group: new Map(groups.map((g) => [g.id, g.name])),
      unit: new Map(units.map((u) => [u.id, u.name])),
      karat: new Map(goldTypes.map((g) => [g.id, g.code])),
    }),
    [groups, units, goldTypes],
  );
  const groupName = (id: string) => names.group.get(id) ?? "";
  // Nhiều món: chỉ vẽ phần đang nhìn thấy.
  const scrollRef = useRef<HTMLDivElement>(null);
  const win = useRowWindow(scrollRef, rows.length);
  const width = 40 + COLS.reduce((s, c) => s + (c.w ?? 240), 0);

  const cell = (p: Product, key: string) => {
    switch (key) {
      case "code":
        return <span className="font-semibold tracking-wide tabular-nums">{p.code}</span>;
      case "barcode":
        return <span className="text-stone-600 tabular-nums">{p.barcode}</span>;
      case "name":
        return <span className="font-medium">{p.name}</span>;
      case "group":
        return <span className="text-stone-600">{groupName(p.groupId)}</span>;
      case "unit":
        return <span className="text-stone-600">{names.unit.get(p.unitId)}</span>;
      case "karat":
        return <span className="font-semibold text-gold-deep">{names.karat.get(p.goldTypeId)}</span>;
      case "gold":
        return fmtWeight(p.goldWeight);
      case "stone":
        return fmtWeight(p.stoneWeight);
      case "total":
        return <span className="font-medium">{fmtWeight(p.totalWeight)}</span>;
      case "labor":
        return fmtMoney(p.laborFee);
      case "stoneFee":
        return fmtMoney(p.stoneFee);
      case "cost":
        return <span className="text-stone-600">{fmtMoney(p.purchasePrice)}</span>;
      case "capital":
        return <span className="text-stone-600">{fmtExact(p.capitalCost)}</span>;
      case "price":
        return p.sellPrice === null ? <span className="text-stone-300">—</span> : <span className="font-semibold">{fmtMoney(p.sellPrice)}</span>;
      case "createdBy":
        return <span className="text-stone-600">{p.createdBy}</span>;
      case "updatedBy":
        return <span className="text-stone-600">{p.updatedBy}</span>;
      case "created":
        return <span className="text-stone-500 tabular-nums">{fmtDate(p.createdAt)}</span>;
      case "updated":
        return <span className="text-stone-500 tabular-nums">{fmtDate(p.updatedAt)}</span>;
    }
  };
  const title = (p: Product, key: string) =>
    key === "name"
      ? p.name
      : key === "created"
        ? fmtDateTime(p.createdAt)
        : key === "updated"
          ? fmtDateTime(p.updatedAt)
          : key === "group"
            ? groupName(p.groupId)
            : key === "createdBy"
              ? (p.createdBy ?? undefined)
              : key === "updatedBy"
                ? (p.updatedBy ?? undefined)
                : undefined;

  const totals: Record<string, string> = {
    gold: fmtWeight(sum((p) => p.goldWeight)),
    stone: fmtWeight(sum((p) => p.stoneWeight)),
    total: fmtWeight(sum((p) => p.totalWeight)),
    labor: fmtMoney(sum((p) => p.laborFee)),
    stoneFee: fmtMoney(sum((p) => p.stoneFee)),
    cost: fmtMoney(sum((p) => p.purchasePrice)),
    capital: fmtExact(Math.round(sum((p) => p.capitalCost) * 1e6) / 1e6),
    price: fmtMoney(sum((p) => p.sellPrice ?? 0)),
  };
  // The "Tổng cộng" label spans every column before the first total.
  const firstTotal = COLS.findIndex((c) => c.key in totals);

  return (
    <div className="relative min-h-0 flex-1">
      {/* overflow-scroll: both scroll bars always there to drag the sheet sideways and down. */}
      <div ref={scrollRef} className="absolute inset-0 overflow-scroll">
        <table style={{ minWidth: width }} className="h-full w-full table-fixed border-separate border-spacing-0 text-[13px]">
          <colgroup>
            <col className="w-10" />
            {COLS.map((c) => (
              <col key={c.key} style={c.w ? { width: c.w } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className={`${th} text-center`}>
                <input
                  ref={allRef}
                  type="checkbox"
                  checked={all}
                  onChange={(e) => onCheckAll(e.target.checked)}
                  aria-label={t("products.checkAll")}
                  className="size-4 cursor-pointer accent-ink align-middle"
                />
              </th>
              {COLS.map((c) => (
                <th key={c.key} className={`${th} ${ALIGN[c.align]}`}>
                  {t(c.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <SpacerRow height={win.padTop} span={COLS.length + 1} />
            {rows.slice(win.start, win.end).map((p, i) => {
              const index = win.start + i;
              const active = p.id === activeId;
              const on = checked.has(p.id);
              return (
                <tr
                  key={p.id}
                  tabIndex={0}
                  aria-selected={active}
                  onClick={() => onActivate(p.id)}
                  onDoubleClick={() => onOpen(p.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter") onOpen(p.id);
                    if (e.key === " ") {
                      e.preventDefault();
                      onCheck(p.id);
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const nextIndex = index + (e.key === "ArrowDown" ? 1 : -1);
                      const next = rows[nextIndex];
                      if (next) {
                        win.focusRow(nextIndex, next.id);
                        onActivate(next.id);
                      }
                    }
                  }}
                  data-row={p.id}
                  className={`h-9 cursor-default outline-none transition-colors ${active ? "bg-gold/12" : on ? "bg-gold/[0.06]" : "hover:bg-ivory/70"} ${
                    p.status === "SOLD" ? "text-stone-400 [&_span]:text-stone-400" : "text-ink"
                  } focus-visible:bg-gold/12`}
                >
                  <td className={`${td} relative text-center`}>
                    {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-gold" />}
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => onCheck(p.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={p.code}
                      className="size-4 cursor-pointer accent-ink align-middle"
                    />
                  </td>
                  {COLS.map((c) => (
                    <td key={c.key} title={title(p, c.key)} className={`${td} ${ALIGN[c.align]}`}>
                      {cell(p, c.key)}
                    </td>
                  ))}
                </tr>
              );
            })}
            <SpacerRow height={win.padBottom} span={COLS.length + 1} />

            {/* Keeps the totals at the bottom of the panel when there are few rows. Plain: no column lines below the last row. */}
            <tr aria-hidden className="h-full">
              <td colSpan={COLS.length + 1} className="p-0" />
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className={foot} />
              <td className={`${foot} font-normal text-stone-600`} colSpan={firstTotal}>
                {t("products.total")}
              </td>
              {COLS.slice(firstTotal).map((c) => (
                <td key={c.key} className={`${foot} ${ALIGN[c.align]}`}>
                  {totals[c.key] ?? ""}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      {rows.length === 0 && (
        // Over the sheet, not in it: centered in what is visible (however wide the sheet), between the header and the totals.
        <div className="pointer-events-none absolute inset-x-0 top-10 bottom-14 flex items-center justify-center">
          <div className="flex flex-col items-center gap-2 text-center text-stone-500">
            <span className="flex size-14 items-center justify-center rounded-full bg-ivory text-gold-deep">
              <PackageSearch size={26} />
            </span>
            <p className="font-semibold text-ink">{t("products.empty")}</p>
            <p className="text-sm">{t("products.empty.desc")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
