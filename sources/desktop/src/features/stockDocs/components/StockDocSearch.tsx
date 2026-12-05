import DocumentSearchActions from "../../../components/ui/DocumentSearchActions";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, FileSearch, Filter, Loader2, RotateCcw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconActionNew, IconActionSearch } from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import { useToast } from "../../../components/ui/Toast";
import { errorText } from "../../branches/lib/errors";
import { suppliersApi } from "../../partners/actions/partners";
import type { Supplier } from "../../partners/lib/types";
import type { GoldType } from "../../priceList/lib/types";
import { fmtTransactionDate, fmtDateTime } from "../../products/lib/catalog";
import { card, inputBase } from "../../sales/components/ui";
import { fmtMoney, fmtWeight } from "../../sales/lib/format";
import { localToday } from "../../sales/lib/invoice";
import type { Warehouse } from "../../warehouses/lib/types";
import { fetchStockDoc, fetchStockDocs, ISSUE_REASONS, type IssueReason, type StockDoc, type StockDocKind } from "../actions/stockDocs";
import { RESULT_TONE } from "../lib/tones";

interface Props {
  kind: StockDocKind;
  active: boolean;
  /** Chi nhánh đang chọn trên header; null = mọi chi nhánh. */
  branchId: string | null;
  warehouses: Warehouse[];
  goldTypes: GoldType[];
  onOpen: (doc: StockDoc) => void;
  onNew: () => void;
  onBack: () => void;
}

interface Filters {
  from: string;
  to: string;
  keyword: string;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monthStart = (offset = 0) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
};
const blank = (): Filters => ({ from: iso(monthStart()), to: localToday(), keyword: "" });
const RANGES = [
  { key: "today", range: () => [localToday(), localToday()] },
  { key: "thisMonth", range: () => [iso(monthStart()), localToday()] },
  { key: "lastMonth", range: () => [iso(monthStart(-1)), iso(new Date(monthStart().getTime() - 86_400_000))] },
  { key: "thisYear", range: () => [`${new Date().getFullYear()}-01-01`, localToday()] },
] as const;

const box = `${inputBase} h-8!`;

/**
 * Trang tìm phiếu kho (xuất / chuyển / kiểm), cùng tab với màn lập phiếu:
 * bảng phiếu ở trên, các món của phiếu đang chọn ở dưới, bộ lọc bên phải.
 */
export default function StockDocSearch(p: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState<Filters>(blank);
  const [rows, setRows] = useState<StockDoc[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, StockDoc>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  /** Lọc thêm ở máy: lý do xuất, nhà cung cấp, kho. "" = tất cả. */
  const [reason, setReason] = useState<IssueReason | "">("");
  const [supplierId, setSupplierId] = useState<string | null>("");
  const [warehouseId, setWarehouseId] = useState<string | null>("");
  const tableRef = useRef<HTMLTableSectionElement>(null);

  const fRef = useRef(f);
  fRef.current = f;
  const apply = (next: Filters) => {
    fRef.current = next;
    setF(next);
  };

  const search = useCallback(
    async (filters: Filters) => {
      if (filters.from && filters.to && filters.from > filters.to) return toast.warning(t("receipts.search.badRange"));
      setLoading(true);
      try {
        const found = await fetchStockDocs(p.kind, { branchId: p.branchId, ...filters });
        setRows(found);
        setDetails({});
        setSelectedId((id) => (found.some((r) => r.id === id) ? id : (found[0]?.id ?? null)));
      } catch (err) {
        toast.error(errorText(err, t));
      } finally {
        setLoading(false);
      }
    },
    [p.kind, p.branchId, t, toast],
  );

  useEffect(() => {
    if (p.active) void search(fRef.current);
  }, [p.active, search]);

  useEffect(() => {
    if (p.kind !== "issue" || !p.active) return;
    suppliersApi
      .list(p.branchId ? { branchId: p.branchId } : undefined)
      .then(setSuppliers)
      .catch(() => setSuppliers([]));
  }, [p.kind, p.active, p.branchId]);

  const whName = useMemo(() => new Map(p.warehouses.map((w) => [w.id, w.name])), [p.warehouses]);
  const supName = useMemo(() => new Map(suppliers.map((s) => [s.id, s.name])), [suppliers]);
  const gtCode = useMemo(() => new Map(p.goldTypes.map((g) => [g.id, g.code])), [p.goldTypes]);
  const supplierOptions = useMemo<ComboOption[]>(() => suppliers.map((s) => ({ id: s.id, label: s.name, hint: s.code })), [suppliers]);
  const warehouseOptions = useMemo<ComboOption[]>(
    () => p.warehouses.filter((w) => !p.branchId || w.branchId === p.branchId).map((w) => ({ id: w.id, label: w.name, hint: w.code })),
    [p.warehouses, p.branchId],
  );

  const shown = useMemo(
    () =>
      (rows ?? []).filter(
        (r) =>
          (!reason || r.reason === reason) &&
          (!supplierId || r.supplierId === supplierId) &&
          (!warehouseId || r.warehouseId === warehouseId) &&
          supplierId !== null &&
          warehouseId !== null,
      ),
    [rows, reason, supplierId, warehouseId],
  );
  const selected = shown.find((r) => r.id === selectedId) ?? null;
  const detail = selectedId ? details[selectedId] : undefined;

  useEffect(() => {
    if (!selectedId || details[selectedId]) return;
    let live = true;
    setDetailLoading(true);
    fetchStockDoc(p.kind, selectedId)
      .then((r) => live && setDetails((d) => ({ ...d, [r.id]: r })))
      .catch((err) => live && toast.error(errorText(err, t)))
      .finally(() => live && setDetailLoading(false));
    return () => {
      live = false;
    };
  }, [p.kind, selectedId, details, t, toast]);

  const open = () => detail && p.onOpen(detail);
  const move = (step: number) => {
    const i = shown.findIndex((r) => r.id === selectedId);
    const next = shown[Math.min(shown.length - 1, Math.max(0, i + step))];
    if (next) {
      setSelectedId(next.id);
      tableRef.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.scrollIntoView({ block: "nearest" });
    }
  };

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 whitespace-nowrap last:border-r-0";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 whitespace-nowrap last:border-r-0";
  const num = "text-right tabular-nums";
  const isIssue = p.kind === "issue";
  const isTake = p.kind === "stocktake";
  const docCols = 3 + (isIssue ? 2 : 1) + 1 + (isTake ? 4 : 0) + 3;
  const sum = (k: "lineCount" | "expectedCount" | "foundCount" | "missingCount" | "extraCount") => shown.reduce((s, r) => s + Number(r[k] ?? 0), 0);

  const lines = detail?.lines ?? [];
  const lineSum = (f: (l: (typeof lines)[number]) => number) => lines.reduce((s, l) => s + f(l), 0);
  const lineCols = 8 + (isIssue ? 1 : 0) + (isTake ? 1 : 0);

  return (
    <div className={p.active ? "flex min-h-0 flex-1 flex-col gap-2.5" : "hidden"}>
      <div className="flex min-h-0 flex-1 gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <section aria-label={t("stockDoc.search.results")} className={`${card} flex min-h-0 flex-[1.1] flex-col overflow-hidden`}>
            <Head icon={<FileSearch size={16} />} title={t(`stockDoc.search.title.${p.kind}`)}>
              {loading ? (
                <Loader2 size={15} className="animate-spin text-gold-deep" />
              ) : (
                rows && <span className="text-xs text-stone-500">{t("receipts.search.count", { count: shown.length })}</span>
              )}
            </Head>
            <div className="min-h-0 flex-1 overflow-auto">
              {rows && shown.length === 0 ? (
                <p className="flex h-full min-h-[120px] items-center justify-center text-sm text-stone-500">{t("receipts.search.empty")}</p>
              ) : (
                <table className="h-full w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className={`${th} w-10 text-center`}>#</th>
                      <th className={`${th} text-left`}>{t("stockDoc.no")}</th>
                      <th className={`${th} text-left`}>{t("stockDoc.date")}</th>
                      {isIssue && <th className={`${th} text-left`}>{t("stockDoc.reason")}</th>}
                      {isIssue && <th className={`${th} text-left`}>{t("stockDoc.supplier")}</th>}
                      {!isIssue && <th className={`${th} text-left`}>{t(p.kind === "transfer" ? "stockDoc.toWarehouse" : "stockDoc.stocktakeWarehouse")}</th>}
                      <th className={`${th} text-right`}>{t(isTake ? "stockDoc.sum.scanned" : "stockDoc.sum.count")}</th>
                      {isTake && <th className={`${th} text-right`}>{t("stockDoc.sum.expected")}</th>}
                      {isTake && <th className={`${th} text-right`}>{t("stockDoc.result.FOUND")}</th>}
                      {isTake && <th className={`${th} text-right`}>{t("stockDoc.result.MISSING")}</th>}
                      {isTake && <th className={`${th} text-right`}>{t("stockDoc.result.EXTRA")}</th>}
                      <th className={`${th} min-w-[140px] text-left`}>{t("stockDoc.note")}</th>
                      <th className={`${th} text-left`}>{t("stockDoc.createdBy")}</th>
                      <th className={`${th} text-left`}>{t("receipts.search.col.time")}</th>
                    </tr>
                  </thead>
                  <tbody
                    ref={tableRef}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                        e.preventDefault();
                        move(e.key === "ArrowDown" ? 1 : -1);
                      } else if (e.key === "Enter") open();
                    }}
                    className="outline-none"
                  >
                    {shown.map((r, i) => {
                      const on = r.id === selectedId;
                      const scanned = isTake ? Number(r.foundCount ?? 0) + Number(r.extraCount ?? 0) : r.lineCount;
                      return (
                        <tr
                          key={r.id}
                          data-id={r.id}
                          aria-selected={on}
                          onClick={() => setSelectedId(r.id)}
                          className={`cursor-pointer ${on ? "bg-gold/20" : i % 2 ? "bg-ivory/30 hover:bg-gold/5" : "bg-white hover:bg-gold/5"}`}
                        >
                          <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                          <td className={`${td} font-semibold tracking-wide tabular-nums`}>{r.docNo}</td>
                          <td className={`${td} tabular-nums`}>{fmtTransactionDate(r.date, r.transactionTime)}</td>
                          {isIssue && <td className={td}>{r.reason ? t(`stockDoc.reason.${r.reason}`) : ""}</td>}
                          {isIssue && <td className={`${td} max-w-[200px] truncate`}>{(r.supplierId && supName.get(r.supplierId)) ?? ""}</td>}
                          {!isIssue && (
                            <td className={td}>{r.warehouseId ? (whName.get(r.warehouseId) ?? "") : <span className="text-stone-400">{t("stockDoc.allWarehouses")}</span>}</td>
                          )}
                          <td className={`${td} ${num}`}>{scanned}</td>
                          {isTake && <td className={`${td} ${num}`}>{r.expectedCount ?? 0}</td>}
                          {isTake && <td className={`${td} ${num} text-emerald-700`}>{r.foundCount ?? 0}</td>}
                          {isTake && <td className={`${td} ${num} ${r.missingCount ? "font-semibold text-red-700" : "text-stone-400"}`}>{r.missingCount ?? 0}</td>}
                          {isTake && <td className={`${td} ${num} ${r.extraCount ? "font-semibold text-amber-700" : "text-stone-400"}`}>{r.extraCount ?? 0}</td>}
                          <td className={`${td} max-w-[260px] truncate text-stone-600`} title={r.note ?? ""}>
                            {r.note ?? ""}
                          </td>
                          <td className={`${td} text-stone-600`}>{r.createdBy ?? "—"}</td>
                          <td className={`${td} text-stone-500 tabular-nums`}>{fmtDateTime(r.createdAt)}</td>
                        </tr>
                      );
                    })}
                    <tr aria-hidden className="h-full">
                      <td colSpan={docCols} className="p-0" />
                    </tr>
                  </tbody>
                  {shown.length > 0 && (
                    <tfoot className="font-semibold text-ink">
                      <tr>
                        <td className={foot} colSpan={isIssue ? 5 : 4}>
                          {t("receipts.search.total", { count: shown.length })}
                        </td>
                        <td className={`${foot} ${num}`}>{isTake ? sum("foundCount") + sum("extraCount") : sum("lineCount")}</td>
                        {isTake && <td className={`${foot} ${num}`}>{sum("expectedCount")}</td>}
                        {isTake && <td className={`${foot} ${num}`}>{sum("foundCount")}</td>}
                        {isTake && <td className={`${foot} ${num}`}>{sum("missingCount")}</td>}
                        {isTake && <td className={`${foot} ${num}`}>{sum("extraCount")}</td>}
                        <td className={foot} colSpan={3} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}
            </div>
          </section>

          <section aria-label={t("receipts.search.lines")} className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <Head
              title={selected ? t("receipts.search.linesOf", { no: selected.docNo }) : t("receipts.search.lines")}
              sub={selected ? fmtTransactionDate(selected.date, selected.transactionTime) : undefined}
            >
              {detailLoading && <Loader2 size={15} className="animate-spin text-gold-deep" />}
            </Head>
            {selected ? (
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="h-full w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className={`${th} w-10 text-center`}>#</th>
                      <th className={`${th} text-left`}>{t("products.col.code")}</th>
                      <th className={`${th} min-w-[180px] text-left`}>{t("sales.col.name")}</th>
                      <th className={`${th} text-left`}>{t("sales.col.karat")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.weight")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.stone")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.gold")}</th>
                      <th className={`${th} text-left`}>{t(isTake ? "stockDoc.col.bookWarehouse" : "stockDoc.col.fromWarehouse")}</th>
                      {isIssue && <th className={`${th} text-right`}>{t("stockDoc.col.capital")}</th>}
                      {isTake && <th className={`${th} text-left`}>{t("stockDoc.col.result")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => (
                      <tr key={`${l.lineNo}-${l.product.id}`} className={i % 2 ? "bg-ivory/30" : "bg-white"}>
                        <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                        <td className={`${td} font-semibold tracking-wide tabular-nums`}>{l.product.code}</td>
                        <td className={`${td} max-w-[260px] truncate font-medium text-ink`} title={l.product.name}>
                          {l.product.name}
                        </td>
                        <td className={`${td} font-semibold text-gold-deep`}>{gtCode.get(l.product.goldTypeId) ?? ""}</td>
                        <td className={`${td} ${num}`}>{fmtWeight(Number(l.product.totalWeight))}</td>
                        <td className={`${td} ${num} text-stone-500`}>{Number(l.product.stoneWeight) ? fmtWeight(Number(l.product.stoneWeight)) : ""}</td>
                        <td className={`${td} ${num}`}>{fmtWeight(Number(l.product.goldWeight))}</td>
                        <td className={`${td} text-stone-600`}>{(l.warehouseId && whName.get(l.warehouseId)) ?? ""}</td>
                        {isIssue && <td className={`${td} ${num}`}>{fmtMoney(Number(l.capitalCost ?? 0))}</td>}
                        {isTake && (
                          <td className={td}>
                            {l.result && (
                              <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${RESULT_TONE[l.result]}`}>{t(`stockDoc.result.${l.result}`)}</span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr aria-hidden className="h-full">
                      <td colSpan={lineCols} className="p-0" />
                    </tr>
                  </tbody>
                  {lines.length > 0 && (
                    <tfoot className="font-semibold text-ink">
                      <tr>
                        <td className={foot} colSpan={4}>
                          {t("stockDoc.total", { count: lines.length })}
                        </td>
                        <td className={`${foot} ${num}`}>{fmtWeight(lineSum((l) => Number(l.product.totalWeight)))}</td>
                        <td className={`${foot} ${num} text-stone-500`}>{fmtWeight(lineSum((l) => Number(l.product.stoneWeight)))}</td>
                        <td className={`${foot} ${num}`}>{fmtWeight(lineSum((l) => Number(l.product.goldWeight)))}</td>
                        <td className={foot} />
                        {isIssue && <td className={`${foot} ${num}`}>{fmtMoney(lineSum((l) => Number(l.capitalCost ?? 0)))}</td>}
                        {isTake && <td className={foot} />}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            ) : (
              <p className="flex flex-1 items-center justify-center text-sm text-stone-500">{t("receipts.search.pick")}</p>
            )}
          </section>
        </div>

        <form
          aria-label={t("receipts.search.filters")}
          onSubmit={(e) => {
            e.preventDefault();
            void search(fRef.current);
          }}
          className={`${card} flex w-[300px] shrink-0 flex-col overflow-y-auto`}
        >
          <Head icon={<Filter size={15} />} title={t("receipts.search.filters")} />
          <div className="flex flex-col gap-2.5 px-3 py-2.5">
            <div className="grid grid-cols-2 gap-2">
              <F label={t("receipts.search.from")}>
                <input type="date" value={f.from} max={f.to || undefined} onChange={(e) => apply({ ...fRef.current, from: e.target.value })} className={`${box} tabular-nums`} />
              </F>
              <F label={t("receipts.search.to")}>
                <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => apply({ ...fRef.current, to: e.target.value })} className={`${box} tabular-nums`} />
              </F>
            </div>
            <div className="flex flex-wrap gap-1">
              {RANGES.map((r) => {
                const [from, to] = r.range();
                const on = f.from === from && f.to === to;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => {
                      const next = { ...fRef.current, from, to };
                      apply(next);
                      void search(next);
                    }}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 ${on ? "bg-ink text-paper" : "bg-ivory text-stone-600 hover:text-ink"}`}
                  >
                    {t(`receipts.search.range.${r.key}`)}
                  </button>
                );
              })}
            </div>
            <F label={t("receipts.search.keyword")}>
              <input value={f.keyword} onChange={(e) => apply({ ...fRef.current, keyword: e.target.value })} placeholder={t(`stockDoc.search.hint.${p.kind}`)} className={box} />
            </F>

            <div className="mt-1 flex flex-col gap-2.5 border-t border-dashed border-line pt-2.5">
              {isIssue && (
                <>
                  <F label={t("stockDoc.reason")}>
                    <select value={reason} onChange={(e) => setReason(e.target.value as IssueReason | "")} className={box}>
                      <option value="">{t("receipts.search.pay.all")}</option>
                      {ISSUE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {t(`stockDoc.reason.${r}`)}
                        </option>
                      ))}
                    </select>
                  </F>
                  <F label={t("stockDoc.supplier")}>
                    <ComboInput label={t("stockDoc.supplier")} options={supplierOptions} value={supplierId} onChange={setSupplierId} placeholder={t("receipts.search.any")} />
                  </F>
                </>
              )}
              {!isIssue && (
                <F label={t(p.kind === "transfer" ? "stockDoc.toWarehouse" : "stockDoc.stocktakeWarehouse")}>
                  <ComboInput label={t("stockDoc.col.warehouse")} options={warehouseOptions} value={warehouseId} onChange={setWarehouseId} placeholder={t("receipts.search.any")} />
                </F>
              )}
            </div>
          </div>

          <div className="mt-auto flex gap-2 border-t border-line bg-ivory/40 p-2.5">
            <button
              type="submit"
              disabled={loading}
              className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-gold text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-70"
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              {t("receipts.search.run")}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = blank();
                apply(next);
                setReason("");
                setSupplierId("");
                setWarehouseId("");
                void search(next);
              }}
              className="flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm font-medium text-stone-600 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
            >
              <RotateCcw size={14} />
              {t("receipts.search.reset")}
            </button>
          </div>
        </form>
      </div>

      <div className={`${card} flex shrink-0 items-center gap-1 px-1.5 py-1.5`}>
        <button
          type="button"
          onClick={p.onNew}
          title={`${t("sales.action.new")} (F4)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1"
        >
          <IconActionNew ink={PAPER} />
          {t("sales.action.new")}
        </button>
        <DocumentSearchActions path={({ issue: "/stock-issues", transfer: "/stock-transfers", stocktake: "/stocktakes" }[p.kind])} selected={selected && detail ? { ...detail, date: detail.date } : null} disabled={loading || detailLoading} onChanged={() => search(fRef.current)} />
        <Bar onClick={open} disabled={!detail} title={`${t("receipts.search.open")} (Enter)`}>
          <IconActionSearch ink={INK} />
          {t("receipts.search.open")}
        </Bar>
        <span className="flex-1" />
        <Bar onClick={p.onBack} title={`${t("receipts.search.back")} (F12)`}>
          <ArrowLeft size={16} />
          {t("receipts.search.back")}
        </Bar>
      </div>
    </div>
  );
}

function Head({ icon, title, sub, children }: { icon?: ReactNode; title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3">
      {icon && <span className="text-gold-deep">{icon}</span>}
      <h2 className="text-sm font-semibold whitespace-nowrap text-ink">{title}</h2>
      {sub && <span className="truncate text-xs text-stone-500">· {sub}</span>}
      <span className="flex-1" />
      {children}
    </div>
  );
}

function F({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[11px] font-medium text-stone-500">{label}</span>
      {children}
    </label>
  );
}

function Bar({ onClick, disabled, title, children }: { onClick: () => void; disabled?: boolean; title: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-stone-700 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 disabled:grayscale disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
