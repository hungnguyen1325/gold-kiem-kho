import DocumentSearchActions from "../../../components/ui/DocumentSearchActions";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, FileSearch, Filter, Loader2, RotateCcw, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconActionNew, IconActionSearch } from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import { useToast } from "../../../components/ui/Toast";
import { errorText } from "../../branches/lib/errors";
import { fmtTransactionDate, fmtDateTime, fold } from "../../products/lib/catalog";
import { fetchInvoice, fetchInvoices, type SalesInvoice } from "../actions/sales";
import { fmtMoney, fmtWeight } from "../lib/format";
import { localToday } from "../lib/invoice";
import type { InvoiceType } from "../lib/types";
import { card, inputBase } from "./ui";

interface SalesSearchProps {
  /** Trang tìm kiếm đang hiện (ẩn thì vẫn giữ kết quả). */
  active: boolean;
  /** Chi nhánh đang chọn trên header; null = mọi chi nhánh. */
  branchId: string | null;
  /** Mở hóa đơn (kèm dòng) ở màn bán hàng. */
  onOpen: (invoice: SalesInvoice) => void;
  onEdit: (invoice: SalesInvoice) => void;
  onNew: () => void;
  onBack: () => void;
}

interface Filters {
  status: "ALL" | "PENDING" | "SETTLED" | "DELETED";
  from: string;
  to: string;
  keyword: string;
  product: string;
}

type Kind = "all" | Exclude<InvoiceType, "empty">;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const monthStart = (offset = 0) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + offset, 1);
};
const blank = (): Filters => ({ status: "ALL", from: localToday(), to: localToday(), keyword: "", product: "" });

/** Khoảng ngày bấm nhanh. */
const RANGES = [
  { key: "today", range: () => [localToday(), localToday()] },
  { key: "thisMonth", range: () => [iso(monthStart()), localToday()] },
  { key: "lastMonth", range: () => [iso(monthStart(-1)), iso(new Date(monthStart().getTime() - 86_400_000))] },
  { key: "thisYear", range: () => [`${new Date().getFullYear()}-01-01`, localToday()] },
] as const;

const typeOf = (r: SalesInvoice): Exclude<InvoiceType, "empty"> => (r.sellCount && r.buyCount ? "exchange" : r.buyCount ? "buy" : "sell");
const TYPE_TONE: Record<Exclude<InvoiceType, "empty">, string> = {
  sell: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  buy: "bg-sky-50 text-sky-700 ring-sky-200",
  exchange: "bg-ink text-gold ring-ink",
};

const box = `${inputBase} h-8!`;

/**
 * Trang tìm hóa đơn mua bán, cùng tab với màn bán hàng (như trang tìm phiếu nhập):
 *   ┌ Hóa đơn (kết quả) ────────────────────────────────────┐ ┌ Bộ lọc ────────┐
 *   │ Số HĐ · Ngày · Loại · Khách · … · Khách trả / trả khách│ │ Từ / đến ngày   │
 *   ├ Hàng trong hóa đơn đang chọn ─────────────────────────┤ │ Số HĐ / khách,  │
 *   │ Loại · Mã · Hàng hóa · Tuổi · TL · Giá · … · Thành tiền│ │ hàng, loại, NV  │
 *   └ tổng ─────────────────────────────────────────────────┘ └ [Tìm] [Bỏ lọc] ┘
 *   [Thêm mới] [Xem hóa đơn] ……………………………………………… [Quay lại bán hàng]
 */
export default function SalesSearch(p: SalesSearchProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [f, setF] = useState<Filters>(blank);
  const [staff, setStaff] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [rows, setRows] = useState<SalesInvoice[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Hóa đơn đã tải kèm dòng (theo id). */
  const [details, setDetails] = useState<Record<string, SalesInvoice>>({});
  const [detailLoading, setDetailLoading] = useState(false);
  const tableRef = useRef<HTMLTableSectionElement>(null);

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
      setLoading(true);
      try {
        const found = await fetchInvoices({ branchId: p.branchId, ...filters });
        setRows(found);
        // Hóa đơn vừa sửa / xóa: tải lại dòng khi chọn.
        setDetails({});
        setSelectedId((id) => (found.some((r) => r.id === id) ? id : (found[0]?.id ?? null)));
      } catch (err) {
        toast.error(errorText(err, t));
      } finally {
        setLoading(false);
      }
    },
    [p.branchId, t, toast],
  );

  // Mỗi lần mở trang và khi đổi chi nhánh trên header: tìm lại theo bộ lọc hiện tại.
  useEffect(() => {
    if (p.active) void search(fRef.current);
  }, [p.active, search]);

  // Lọc thêm ở máy: loại hóa đơn, nhân viên.
  const staffs = useMemo(() => [...new Set((rows ?? []).map((r) => r.staffName).filter((x): x is string => !!x))].sort(), [rows]);
  const shown = useMemo(
    () => (rows ?? []).filter((r) => (kind === "all" || typeOf(r) === kind) && (!staff || fold(r.staffName ?? "").includes(fold(staff)))),
    [rows, kind, staff],
  );
  const sum = (k: "sellCount" | "buyCount" | "sellAmount" | "buyAmount" | "discountAmount" | "wastageAmount" | "netAmount") =>
    shown.reduce((s, r) => s + Number(r[k]), 0);

  const selected = shown.find((r) => r.id === selectedId) ?? null;
  const detail = selectedId ? details[selectedId] : undefined;

  useEffect(() => {
    if (!selectedId || details[selectedId]) return;
    let live = true;
    setDetailLoading(true);
    fetchInvoice(selectedId)
      .then((r) => live && setDetails((d) => ({ ...d, [r.id]: r })))
      .catch((err) => live && toast.error(errorText(err, t)))
      .finally(() => live && setDetailLoading(false));
    return () => {
      live = false;
    };
  }, [selectedId, details, t, toast]);

  const staffOptions = useMemo<ComboOption[]>(() => staffs.map((x) => ({ id: x, label: x })), [staffs]);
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
  /** Số phải thu: dương = khách trả (xanh lá), âm = trả khách (xanh dương, có dấu −). */
  const net = (v: number) => <span className={v > 0 ? "text-emerald-700" : v < 0 ? "text-sky-700" : "text-stone-400"}>{v < 0 ? "−" : ""}{fmtMoney(Math.abs(v))}</span>;

  const lines = detail?.lines ?? [];
  const lineSum = (k: "qty" | "totalWeight" | "stoneWeight" | "goldWeight") => lines.reduce((s, l) => s + Number(l[k]), 0);
  const lineAmount = lines.reduce((s, l) => s + (l.kind === "SELL" ? 1 : -1) * Number(l.amount), 0);

  return (
    <div className={p.active ? "flex min-h-0 flex-1 flex-col gap-2.5" : "hidden"}>
      <div className="flex min-h-0 flex-1 gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          {/* 1 · các hóa đơn tìm được */}
          <section aria-label={t("sales.search.results")} className={`${card} flex min-h-0 flex-[1.1] flex-col overflow-hidden`}>
            <Head icon={<FileSearch size={16} />} title={t("sales.search.results")}>
              {loading ? (
                <Loader2 size={15} className="animate-spin text-gold-deep" />
              ) : (
                rows && <span className="text-xs text-stone-500">{t("sales.search.count", { count: shown.length })}</span>
              )}
            </Head>
            <div className="min-h-0 flex-1 overflow-auto">
              {rows && shown.length === 0 ? (
                <p className="flex h-full min-h-[120px] items-center justify-center text-sm text-stone-500">{t("sales.search.empty")}</p>
              ) : (
                <table className="h-full w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className={`${th} w-10 text-center`}>#</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.no")}</th><th className={th}>Trạng thái</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.date")}</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.type")}</th>
                      <th className={`${th} text-left`}>{t("sales.customer")}</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.phone")}</th>
                      <th className={`${th} text-right`}>{t("sales.search.col.sellCount")}</th>
                      <th className={`${th} text-right`}>{t("sales.search.col.buyCount")}</th>
                      <th className={`${th} text-right`}>{t("sales.pay.sell")}</th>
                      <th className={`${th} text-right`}>{t("sales.pay.buy")}</th>
                      <th className={`${th} text-right`}>{t("sales.search.col.deduct")}</th>
                      <th className={`${th} text-right`}>{t("sales.search.col.net")}</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.staff")}</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.time")}</th>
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
                      const type = typeOf(r);
                      return (
                        <tr
                          key={r.id}
                          data-id={r.id}
                          aria-selected={on}
                          onClick={() => setSelectedId(r.id)}
                          className={`cursor-pointer ${on ? "bg-gold/20" : i % 2 ? "bg-ivory/30 hover:bg-gold/5" : "bg-white hover:bg-gold/5"}`}
                        >
                          <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                          <td className={`${td} font-semibold tracking-wide tabular-nums`}>{r.invoiceNo}</td><td className={td}>{r.status === "SETTLED" ? "Đã thu chi" : r.status === "DELETED" ? "Đã xóa" : "Hóa đơn treo"}</td>
                          <td className={`${td} tabular-nums`}>{fmtTransactionDate(r.invoiceDate, r.transactionTime)}</td>
                          <td className={td}>
                            <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${TYPE_TONE[type]}`}>{t(`sales.type.${type}`)}</span>
                          </td>
                          <td className={`${td} max-w-[200px] truncate`}>{r.customerName ?? <span className="text-stone-400">{t("sales.search.walkIn")}</span>}</td>
                          <td className={`${td} text-stone-600 tabular-nums`}>{r.customerPhone ?? ""}</td>
                          <td className={`${td} ${num}`}>{r.sellCount || ""}</td>
                          <td className={`${td} ${num}`}>{r.buyCount || ""}</td>
                          <td className={`${td} ${num}`}>{Number(r.sellAmount) ? fmtMoney(Number(r.sellAmount)) : ""}</td>
                          <td className={`${td} ${num}`}>{Number(r.buyAmount) ? fmtMoney(Number(r.buyAmount)) : ""}</td>
                          <td className={`${td} ${num} text-stone-500`}>
                            {Number(r.discountAmount) + Number(r.wastageAmount) ? fmtMoney(Number(r.discountAmount) + Number(r.wastageAmount)) : ""}
                          </td>
                          <td className={`${td} ${num} font-semibold`}>{net(Number(r.netAmount))}</td>
                          <td className={`${td} text-stone-600`}>{r.staffName ?? r.createdBy ?? "—"}</td>
                          <td className={`${td} text-stone-500 tabular-nums`}>{fmtDateTime(r.createdAt)}</td>
                        </tr>
                      );
                    })}
                    {/* Dòng đệm: hút phần trống để dòng tổng luôn nằm ở đáy khung. */}
                    <tr aria-hidden className="h-full">
                      <td colSpan={14} className="p-0" />
                    </tr>
                  </tbody>
                  {shown.length > 0 && (
                    <tfoot className="font-semibold text-ink">
                      <tr>
                        <td className={foot} colSpan={6}>
                          {t("sales.search.total", { count: shown.length })}
                        </td>
                        <td className={`${foot} ${num}`}>{sum("sellCount")}</td>
                        <td className={`${foot} ${num}`}>{sum("buyCount")}</td>
                        <td className={`${foot} ${num}`}>{fmtMoney(sum("sellAmount"))}</td>
                        <td className={`${foot} ${num}`}>{fmtMoney(sum("buyAmount"))}</td>
                        <td className={`${foot} ${num} text-stone-500`}>{fmtMoney(sum("discountAmount") + sum("wastageAmount"))}</td>
                        <td className={`${foot} ${num}`}>{net(sum("netAmount"))}</td>
                        <td className={foot} colSpan={2} />
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}
            </div>
          </section>

          {/* 2 · hàng trong hóa đơn đang chọn */}
          <section aria-label={t("sales.search.lines")} className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <Head
              title={selected ? t("sales.search.linesOf", { no: selected.invoiceNo }) : t("sales.search.lines")}
              sub={selected ? `${selected.customerName ?? t("sales.search.walkIn")} · ${fmtTransactionDate(selected.invoiceDate, selected.transactionTime)}` : undefined}
            >
              {detailLoading && <Loader2 size={15} className="animate-spin text-gold-deep" />}
            </Head>
            {selected ? (
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="h-full w-full border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className={`${th} w-10 text-center`}>#</th>
                      <th className={`${th} text-left`}>{t("sales.search.col.kind")}</th>
                      <th className={`${th} text-left`}>{t("products.col.code")}</th>
                      <th className={`${th} min-w-[180px] text-left`}>{t("sales.col.name")}</th>
                      <th className={`${th} text-left`}>{t("sales.col.karat")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.qty")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.weight")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.stone")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.gold")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.price")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.labor")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.stoneFee")}</th>
                      <th className={`${th} text-right`}>{t("sales.col.amount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => {
                      const sell = l.kind === "SELL";
                      return (
                        <tr key={l.lineNo} className={i % 2 ? "bg-ivory/30" : "bg-white"}>
                          <td className={`${td} text-center text-stone-400 tabular-nums`}>{l.lineNo}</td>
                          <td className={td}>
                            <span className={`rounded px-1 text-[10px] leading-4 font-semibold ring-1 ring-inset ${sell ? TYPE_TONE.sell : TYPE_TONE.buy}`}>
                              {t(`sales.kind.${sell ? "sell" : "buy"}`)}
                            </span>
                          </td>
                          <td className={`${td} font-semibold tracking-wide tabular-nums`}>{l.code}</td>
                          <td className={`${td} max-w-[260px] truncate font-medium text-ink`} title={l.name}>
                            {l.name}
                          </td>
                          <td className={`${td} font-semibold text-gold-deep`}>{l.goldTypeCode ?? ""}</td>
                          <td className={`${td} ${num}`}>{l.qty}</td>
                          <td className={`${td} ${num}`}>{fmtWeight(Number(l.totalWeight))}</td>
                          <td className={`${td} ${num} text-stone-500`}>{Number(l.stoneWeight) ? fmtWeight(Number(l.stoneWeight)) : ""}</td>
                          <td className={`${td} ${num}`}>{fmtWeight(Number(l.goldWeight))}</td>
                          <td className={`${td} ${num}`}>{fmtMoney(Number(l.price))}</td>
                          <td className={`${td} ${num}`}>{Number(l.laborFee) ? fmtMoney(Number(l.laborFee)) : ""}</td>
                          <td className={`${td} ${num}`}>{Number(l.stoneFee) ? fmtMoney(Number(l.stoneFee)) : ""}</td>
                          <td className={`${td} ${num} font-semibold ${sell ? "text-emerald-700" : "text-sky-700"}`}>
                            {sell ? "" : "−"}
                            {fmtMoney(Number(l.amount))}
                          </td>
                        </tr>
                      );
                    })}
                    <tr aria-hidden className="h-full">
                      <td colSpan={13} className="p-0" />
                    </tr>
                  </tbody>
                  {lines.length > 0 && (
                    <tfoot className="font-semibold text-ink">
                      <tr>
                        <td className={foot} colSpan={5}>
                          {t("sales.search.lineTotal", { count: lines.length })}
                        </td>
                        <td className={`${foot} ${num}`}>{lineSum("qty")}</td>
                        <td className={`${foot} ${num}`}>{fmtWeight(lineSum("totalWeight"))}</td>
                        <td className={`${foot} ${num} text-stone-500`}>{lineSum("stoneWeight") ? fmtWeight(lineSum("stoneWeight")) : ""}</td>
                        <td className={`${foot} ${num}`}>{fmtWeight(lineSum("goldWeight"))}</td>
                        <td className={foot} colSpan={3} />
                        <td className={`${foot} ${num}`}>{net(lineAmount)}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            ) : (
              <p className="flex flex-1 items-center justify-center text-sm text-stone-500">{t("sales.search.pick")}</p>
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

            <F label={t("sales.search.keyword")}>
              <input value={f.keyword} onChange={(e) => set("keyword", e.target.value)} placeholder={t("sales.search.keywordHint")} className={box} />
            </F>
            <F label={t("sales.search.product")}>
              <input value={f.product} onChange={(e) => set("product", e.target.value)} placeholder={t("sales.search.productHint")} className={box} />
            </F>

            <div className="mt-1 border-t border-dashed border-line pt-2.5">
              <F label={t("sales.search.col.staff")}>
                <ComboInput free label={t("sales.search.col.staff")} options={staffOptions} value={staff} onChange={(v) => setStaff(v ?? "")} placeholder={t("receipts.search.any")} />
              </F>
              <fieldset className="mt-2.5 flex flex-col gap-1">
                <legend className="mb-1 text-[11px] font-medium text-stone-500">{t("sales.search.col.type")}</legend>
                {(["all", "sell", "buy", "exchange"] as const).map((k) => (
                  <label key={k} className="flex cursor-pointer items-center gap-2 text-sm text-stone-700">
                    <input type="radio" name="sales-kind" checked={kind === k} onChange={() => setKind(k)} className="accent-[var(--color-gold-deep)]" />
                    {k === "all" ? t("receipts.search.pay.all") : t(`sales.type.${k}`)}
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
                setKind("all");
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
          title={`${t("sales.action.new")} (F4)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1"
        >
          <IconActionNew ink={PAPER} />
          {t("sales.action.new")}
        </button>
        <select aria-label="Trạng thái hóa đơn" value={f.status} onChange={e => { const next = { ...f, status: e.target.value as Filters["status"] }; apply(next); void search(next); }} className={box}><option value="ALL">Hóa đơn chưa xóa</option><option value="PENDING">Hóa đơn treo</option><option value="SETTLED">Đã thu chi</option><option value="DELETED">Đã xóa</option></select>
        <DocumentSearchActions path={"/sales-invoices"} selected={selected && detail ? { ...detail, date: detail.invoiceDate } : null} disabled={loading || detailLoading || detail?.status !== "PENDING"} onChanged={() => search(fRef.current)} onEdit={() => detail && p.onEdit(detail)} />
        <Bar onClick={open} disabled={!detail} title={`${t("sales.search.open")} (Enter)`}>
          <IconActionSearch ink={INK} />
          {t("sales.search.open")}
        </Bar>
        <span className="flex-1" />
        <Bar onClick={p.onBack} title={`${t("sales.search.back")} (F12)`}>
          <ArrowLeft size={16} />
          {t("sales.search.back")}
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
