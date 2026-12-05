import DocumentSearchActions from "../../../components/ui/DocumentSearchActions";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, FileSearch, Filter, Loader2, RotateCcw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconActionNew, IconActionPrint, IconActionSearch } from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import { useToast } from "../../../components/ui/Toast";
import { errorText } from "../../branches/lib/errors";
import type { Supplier } from "../../partners/lib/types";
import type { GoldType } from "../../priceList/lib/types";
import { flatTree, fmtTransactionDate, fmtDateTime, fold } from "../../products/lib/catalog";
import type { Product, ProductGroup, Unit } from "../../products/lib/types";
import { card, inputBase } from "../../sales/components/ui";
import { fmtExact, fmtWeight } from "../../sales/lib/format";
import type { Warehouse } from "../../warehouses/lib/types";
import { fetchReceipt, fetchReceipts } from "../actions/receipts";
import { lineOf, today, totalsOf } from "../lib/receipt";
import type { Receipt } from "../lib/types";
import ReceiptLines from "./ReceiptLines";

interface ReceiptSearchProps {
  /** Trang tìm kiếm đang hiện (ẩn thì vẫn giữ kết quả, không bắt phím). */
  active: boolean;
  /** Chi nhánh đang chọn trên header; null = mọi chi nhánh. */
  branchId: string | null;
  warehouses: Warehouse[];
  suppliers: Supplier[];
  groups: ProductGroup[];
  goldTypes: GoldType[];
  units: Unit[];
  printing: boolean;
  /** In tem cho các món của phiếu; trả về các món đã ghi nhận in (null = không in). */
  onPrintTags: (receipt: Receipt) => Promise<Product[] | null>;
  /** Mở phiếu ở màn lập phiếu (chỉ xem). */
  onOpen: (receipt: Receipt) => void;
  onNew: () => void;
  onBack: () => void;
}

type Pay = "all" | "debt" | "paid";

interface Filters {
  from: string;
  to: string;
  keyword: string;
  /** "" = tất cả; null = đã gõ nhưng không khớp mục nào. */
  supplierId: string | null;
  warehouseId: string | null;
  groupId: string | null;
  product: string;
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monthStart = (offset = 0) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
};
const blank = (): Filters => ({ from: iso(monthStart()), to: today(), keyword: "", supplierId: "", warehouseId: "", groupId: "", product: "" });

/** Khoảng ngày bấm nhanh. */
const RANGES = [
  { key: "today", range: () => [today(), today()] },
  { key: "thisMonth", range: () => [iso(monthStart()), today()] },
  { key: "lastMonth", range: () => [iso(monthStart(-1)), iso(new Date(monthStart().getTime() - 86_400_000))] },
  { key: "thisYear", range: () => [`${new Date().getFullYear()}-01-01`, today()] },
] as const;

const box = `${inputBase} h-8!`;

/**
 * Trang tìm phiếu nhập (thay cho hộp thoại danh sách phiếu), cùng tab với màn lập phiếu:
 *   ┌ Phiếu nhập (kết quả) ─────────────────────────────────┐ ┌ Bộ lọc ────────┐
 *   │ Số phiếu · Ngày · NCC · Kho · Diễn giải · … · Còn nợ  │ │ Từ / đến ngày   │
 *   ├ Hàng trong phiếu đang chọn ───────────────────────────┤ │ Số phiếu, NCC,  │
 *   │ STT · Mã · Mã vạch · Tên · … · Tiền vốn · Giá bán     │ │ kho, nhóm, hàng │
 *   └ tổng ─────────────────────────────────────────────────┘ └ [Tìm] [Bỏ lọc] ┘
 *   [Phiếu mới] [Xem phiếu] | [In tem] ………………………………… [Quay lại lập phiếu]
 */
export default function ReceiptSearch(p: ReceiptSearchProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState<Filters>(blank);
  const [staff, setStaff] = useState("");
  const [pay, setPay] = useState<Pay>("all");
  const [rows, setRows] = useState<Receipt[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Phiếu đã tải kèm dòng (theo id). */
  const [details, setDetails] = useState<Record<string, Receipt>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableSectionElement>(null);

  // Bộ lọc ghi cả vào ref ngay lúc đổi: Enter trong một ô vừa chốt chữ thì form tìm theo giá trị mới luôn.
  const fRef = useRef(f);
  fRef.current = f;
  const apply = (next: Filters) => {
    fRef.current = next;
    setF(next);
  };
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => apply({ ...fRef.current, [k]: v });

  const search = useCallback(
    async (filters: Filters) => {
      if (filters.from && filters.to && filters.from > filters.to) return toast.warning(t("receipts.search.badRange"));
      const unmatched = (["supplierId", "warehouseId", "groupId"] as const).find((k) => filters[k] === null);
      if (unmatched) return toast.warning(t(`receipts.search.noMatch.${unmatched}`));
      setLoading(true);
      try {
        const found = await fetchReceipts({ branchId: p.branchId, ...filters });
        setRows(found);
        setSelectedId((id) => (found.some((r) => r.id === id) ? id : (found[0]?.id ?? null)));
      } catch (err) {
        toast.error(errorText(err, t));
      } finally {
        setLoading(false);
      }
    },
    [p.branchId, t, toast],
  );

  // Lần đầu mở trang và khi đổi chi nhánh trên header: tìm theo bộ lọc hiện tại.
  const opened = p.active || rows !== null;
  useEffect(() => {
    if (opened) void search(fRef.current);
  }, [opened, search]);

  // Lọc thêm ở máy: người lập, tình trạng thanh toán.
  const staffs = useMemo(() => [...new Set((rows ?? []).map((r) => r.createdBy).filter((x): x is string => !!x))].sort(), [rows]);
  const shown = useMemo(
    () => (rows ?? []).filter((r) => (!staff || fold(r.createdBy ?? "").includes(fold(staff))) && (pay === "all" || (pay === "debt" ? r.debt > 0 : r.debt <= 0))),
    [rows, staff, pay],
  );
  const sum = (k: "lineCount" | "totalWeight" | "goldWeight" | "totalCost" | "debt") => shown.reduce((s, r) => s + r[k], 0);

  const selected = shown.find((r) => r.id === selectedId) ?? null;
  const detail = selectedId ? details[selectedId] : undefined;

  // Chọn phiếu nào thì tải các món của phiếu đó (một lần).
  useEffect(() => {
    if (!selectedId || details[selectedId]) return;
    let live = true;
    setDetailLoading(true);
    fetchReceipt(selectedId)
      .then((r) => live && setDetails((d) => ({ ...d, [r.id]: r })))
      .catch((err) => live && toast.error(errorText(err, t)))
      .finally(() => live && setDetailLoading(false));
    return () => {
      live = false;
    };
  }, [selectedId, details, t, toast]);

  const lines = useMemo(() => (detail?.lines ?? []).map(lineOf), [detail]);
  const lineTotals = useMemo(() => totalsOf(lines), [lines]);
  const nameOf = <T extends { id: string; name: string }>(list: T[], id: string | null) => (id ? (list.find((x) => x.id === id)?.name ?? "—") : "—");
  // Gợi ý cho các ô gõ: tên, kèm mã (gõ mã hay tên đều tìm được).
  const storeOptions = useMemo<ComboOption[]>(
    () => p.warehouses.filter((w) => !p.branchId || w.branchId === p.branchId).map((w) => ({ id: w.id, label: w.name, hint: w.code })),
    [p.warehouses, p.branchId],
  );
  const supplierOptions = useMemo<ComboOption[]>(
    () => p.suppliers.filter((s) => !p.branchId || s.branchId === p.branchId).map((s) => ({ id: s.id, label: s.name, hint: s.code })),
    [p.suppliers, p.branchId],
  );
  const groupOptions = useMemo<ComboOption[]>(() => flatTree(p.groups).map(({ group: g }) => ({ id: g.id, label: g.name, hint: g.code })), [p.groups]);
  const staffOptions = useMemo<ComboOption[]>(() => staffs.map((x) => ({ id: x, label: x })), [staffs]);

  const print = async () => {
    if (!detail || p.printing) return;
    const printed = await p.onPrintTags(detail);
    if (!printed) return;
    const byId = new Map(printed.map((x) => [x.id, x]));
    setDetails((d) => ({ ...d, [detail.id]: { ...detail, lines: detail.lines?.map((x) => byId.get(x.id) ?? x) ?? null } }));
  };
  const open = () => detail && p.onOpen(detail);

  // ↑ ↓ đổi phiếu đang chọn; F7 in tem phiếu đang chọn.
  const move = (step: number) => {
    const i = shown.findIndex((r) => r.id === selectedId);
    const next = shown[Math.min(shown.length - 1, Math.max(0, i + step))];
    if (next) {
      setSelectedId(next.id);
      tableRef.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.scrollIntoView({ block: "nearest" });
    }
  };
  const printRef = useRef(print);
  printRef.current = print;
  useEffect(() => {
    if (!p.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F7" || rootRef.current?.closest<HTMLElement>("[role=tabpanel]")?.hidden) return;
      e.preventDefault();
      void printRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p.active]);

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 whitespace-nowrap last:border-r-0";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 whitespace-nowrap last:border-r-0";
  const num = "text-right tabular-nums";

  return (
    <div ref={rootRef} className={p.active ? "flex min-h-0 flex-1 flex-col gap-2.5" : "hidden"}>
      <div className="flex min-h-0 flex-1 gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {/* 1 · các phiếu tìm được */}
          <section aria-label={t("receipts.search.results")} className={`${card} flex min-h-0 flex-[1.1] flex-col overflow-hidden`}>
            <Head icon={<FileSearch size={16} />} title={t("receipts.search.results")}>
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
                      <th className={`${th} text-left`}>{t("receipts.doc.no")}</th>
                      <th className={`${th} text-left`}>{t("receipts.search.col.date")}</th>
                      <th className={`${th} text-left`}>{t("receipts.pay.supplier")}</th>
                      <th className={`${th} text-left`}>{t("receipts.doc.warehouse")}</th>
                      <th className={`${th} text-left`}>{t("receipts.search.col.note")}</th>
                      <th className={`${th} text-right`}>{t("receipts.sum.count")}</th>
                      <th className={`${th} text-right`}>{t("products.col.total")}</th>
                      <th className={`${th} text-right`}>{t("products.col.gold")}</th>
                      <th className={`${th} text-right`}>{t("receipts.search.col.cost")}</th>
                      <th className={`${th} text-right`}>{t("receipts.search.col.paid")}</th>
                      <th className={`${th} text-right`}>{t("receipts.pay.debt")}</th>
                      <th className={`${th} text-left`}>{t("receipts.doc.staff")}</th>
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
                      return (
                        <tr
                          key={r.id}
                          data-id={r.id}
                          aria-selected={on}
                          onClick={() => setSelectedId(r.id)}
                          className={`cursor-pointer ${on ? "bg-gold/20" : i % 2 ? "bg-ivory/30 hover:bg-gold/5" : "bg-white hover:bg-gold/5"}`}
                        >
                          <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                          <td className={`${td} font-semibold tracking-wide tabular-nums`}>{r.receiptNo}</td>
                          <td className={`${td} tabular-nums`}>{fmtTransactionDate(r.receiptDate, r.transactionTime)}</td>
                          <td className={`${td} max-w-[200px] truncate`}>{nameOf(p.suppliers, r.supplierId)}</td>
                          <td className={td}>{nameOf(p.warehouses, r.warehouseId)}</td>
                          <td className={`${td} max-w-[220px] truncate text-stone-600`} title={r.note ?? undefined}>
                            {r.note ?? ""}
                          </td>
                          <td className={`${td} ${num}`}>{r.lineCount}</td>
                          <td className={`${td} ${num}`}>{fmtWeight(r.totalWeight)}</td>
                          <td className={`${td} ${num}`}>{fmtWeight(r.goldWeight)}</td>
                          <td className={`${td} ${num} font-semibold`}>{fmtExact(r.totalCost)}</td>
                          <td className={`${td} ${num} text-stone-600`}>{fmtExact(r.cashPaidCost + r.transferPaidCost)}</td>
                          <td className={`${td} ${num} ${r.debt > 0 ? "font-semibold text-amber-700" : "text-stone-400"}`}>{r.debt > 0 ? fmtExact(r.debt) : "—"}</td>
                          <td className={`${td} text-stone-600`}>{r.createdBy ?? "—"}</td>
                          <td className={`${td} text-stone-500 tabular-nums`}>{fmtDateTime(r.createdAt)}</td>
                        </tr>
                      );
                    })}
                    {/* Dòng đệm: hút phần trống để dòng tổng luôn nằm ở đáy khung, kể cả khi ít dòng. */}
                    <tr aria-hidden className="h-full">
                      <td colSpan={14} className="p-0" />
                    </tr>
                  </tbody>
                  {shown.length > 0 && (
                    <tfoot className="font-semibold text-ink">
                      <tr>
                        <td className={foot} colSpan={6}>
                          {t("receipts.search.total", { count: shown.length })}
                        </td>
                        <td className={`${foot} ${num}`}>{sum("lineCount")}</td>
                        <td className={`${foot} ${num}`}>{fmtWeight(sum("totalWeight"))}</td>
                        <td className={`${foot} ${num}`}>{fmtWeight(sum("goldWeight"))}</td>
                        <td className={`${foot} ${num} text-gold-deep`}>{fmtExact(sum("totalCost"))}</td>
                        <td className={`${foot} ${num}`}>{fmtExact(sum("totalCost") - sum("debt"))}</td>
                        <td className={`${foot} ${num} text-amber-700`}>{fmtExact(sum("debt"))}</td>
                        <td className={foot} colSpan={2} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}
            </div>
          </section>

          {/* 2 · các món của phiếu đang chọn */}
          <section aria-label={t("receipts.search.lines")} className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <Head
              title={selected ? t("receipts.search.linesOf", { no: selected.receiptNo }) : t("receipts.search.lines")}
              sub={selected ? `${nameOf(p.suppliers, selected.supplierId)} · ${nameOf(p.warehouses, selected.warehouseId)} · ${fmtTransactionDate(selected.receiptDate, selected.transactionTime)}` : undefined}
            >
              {detailLoading && <Loader2 size={15} className="animate-spin text-gold-deep" />}
            </Head>
            {selected ? (
              <ReceiptLines lines={lines} totals={lineTotals} groups={p.groups} goldTypes={p.goldTypes} units={p.units} selectedKey={null} readOnly onSelect={() => {}} onRemove={() => {}} />
            ) : (
              <p className="flex flex-1 items-center justify-center text-sm text-stone-500">{t("receipts.search.pick")}</p>
            )}
          </section>
        </div>

        {/* 3 · bộ lọc */}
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
                <input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set("from", e.target.value)} className={`${box} tabular-nums`} />
              </F>
              <F label={t("receipts.search.to")}>
                <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set("to", e.target.value)} className={`${box} tabular-nums`} />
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
              <input value={f.keyword} onChange={(e) => set("keyword", e.target.value)} placeholder={t("receipts.search.keywordHint")} className={box} />
            </F>
            <F label={t("receipts.pay.supplier")}>
              <ComboInput label={t("receipts.pay.supplier")} options={supplierOptions} value={f.supplierId} onChange={(v) => set("supplierId", v)} placeholder={t("receipts.search.any")} />
            </F>
            <F label={t("receipts.doc.warehouse")}>
              <ComboInput label={t("receipts.doc.warehouse")} options={storeOptions} value={f.warehouseId} onChange={(v) => set("warehouseId", v)} placeholder={t("receipts.search.any")} />
            </F>
            <F label={t("products.col.group")}>
              <ComboInput label={t("products.col.group")} options={groupOptions} value={f.groupId} onChange={(v) => set("groupId", v)} placeholder={t("receipts.search.any")} />
            </F>
            <F label={t("receipts.search.product")}>
              <input value={f.product} onChange={(e) => set("product", e.target.value)} placeholder={t("receipts.search.productHint")} className={box} />
            </F>

            <div className="mt-1 border-t border-dashed border-line pt-2.5">
              <F label={t("receipts.doc.staff")}>
                <ComboInput free label={t("receipts.doc.staff")} options={staffOptions} value={staff} onChange={(v) => setStaff(v ?? "")} placeholder={t("receipts.search.any")} />
              </F>
              <fieldset className="mt-2.5 flex flex-col gap-1">
                <legend className="mb-1 text-[11px] font-medium text-stone-500">{t("receipts.search.payState")}</legend>
                {(["all", "debt", "paid"] as const).map((k) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
                    <input type="radio" name="receipt-pay" checked={pay === k} onChange={() => setPay(k)} className="accent-[var(--color-gold-deep)]" />
                    {t(`receipts.search.pay.${k}`)}
                  </label>
                ))}
              </fieldset>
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
                setStaff("");
                setPay("all");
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

      {/* 4 · thanh nút */}
      <div className={`${card} flex shrink-0 items-center gap-1 px-1.5 py-1.5`}>
        <button
          type="button"
          onClick={p.onNew}
          title={`${t("receipts.action.new")} (F4)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1"
        >
          <IconActionNew ink={PAPER} />
          {t("receipts.action.new")}
        </button>
        <DocumentSearchActions path={"/receipts"} selected={selected && detail ? { ...detail, date: detail.receiptDate } : null} disabled={loading || detailLoading} onChanged={() => search(fRef.current)} />
        <Bar onClick={open} disabled={!detail} title={`${t("receipts.search.open")} (Enter)`}>
          <IconActionSearch ink={INK} />
          {t("receipts.search.open")}
        </Bar>
        <span aria-hidden className="mx-1 h-6 w-px bg-line" />
        <button
          type="button"
          disabled={!detail || p.printing}
          onClick={() => void print()}
          title={`${t("receipts.action.printTags")} (F7)`}
          className="flex h-9 items-center gap-1.5 rounded-md border border-gold/50 bg-gold/[0.08] px-3 text-sm font-semibold whitespace-nowrap text-ink outline-none hover:border-gold hover:bg-gold/20 focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:opacity-40 disabled:grayscale"
        >
          {p.printing ? <Loader2 size={16} className="animate-spin" /> : <IconActionPrint ink={INK} />}
          {t("receipts.action.printTags")}
        </button>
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
