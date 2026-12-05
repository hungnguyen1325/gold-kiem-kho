import EmployeeSelect from "../../employees/components/EmployeeSelect";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronDown, FileText, Handshake, Lock, ReceiptText, TrendingUp, Warehouse, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import useDismiss from "../../../components/ui/useDismiss";
import { fmtMoney } from "../lib/format";
import type { InvoiceField } from "../lib/invoice";
import { usePriceBoard } from "../lib/prices";
import type { Invoice, InvoiceType } from "../lib/types";
import { card } from "./ui";

/** Same colors as the lines: sold = emerald, bought = sky, both = navy. Tints the document-number cell. */
const TYPE: Record<InvoiceType, { icon: typeof ArrowUpRight; cell: string; caption: string; value: string }> = {
  empty: { icon: FileText, cell: "bg-ivory/60", caption: "text-stone-500", value: "text-ink disabled:text-stone-600" },
  sell: { icon: ArrowUpRight, cell: "bg-emerald-50", caption: "text-emerald-700", value: "text-ink disabled:text-emerald-950/80" },
  buy: { icon: ArrowDownLeft, cell: "bg-sky-50", caption: "text-sky-700", value: "text-ink disabled:text-sky-950/80" },
  exchange: { icon: ArrowLeftRight, cell: "bg-ink", caption: "text-gold", value: "text-paper" },
};

/** Text inside a cell: no box of its own, the cell is the box. */
const value = "h-6 w-full min-w-0 bg-transparent p-0 text-sm leading-6 font-medium outline-none disabled:cursor-default";

/** Height shared by every block of the strip. */
const BLOCK = "min-h-[56px]";

interface DocBarProps {
  type: InvoiceType;
  invoice: Invoice;
  onField: (field: InvoiceField, value: string) => void;
  /** Before "Thêm mới" / "Sửa": every field is read-only. */
  locked: boolean;
  /** The signed-in cashier, listed first. */
  me: string;
  /** Stores (warehouses) of the invoice's branch. */
  stores: Option[];
  /** "HT bán" / "HT mua": posting rules marked for selling / buying. */
  saleMethods: Option[];
  buyMethods: Option[];
}

/** A select option: a plain string is both value and label. */
type Option = string | { value: string; label: string };

/**
 * Top strip, laid out like the stub of a paper voucher:
 *   [↗ Hóa đơn bán · HD… | Ngày | Nhân viên]  [↗ HT bán | ↙ HT mua]  [↗ Kho bán | ↙ Kho mua]  [Giá | 9999 | 18K ▾]
 * Captions sit inside the cells and the blocks share the width, so nothing is cut off and no gap is left.
 */
export default function DocBar({ type, invoice: inv, onField, locked, stores, saleMethods, buyMethods }: DocBarProps) {
  const { t } = useTranslation();
  const tone = TYPE[type];
  const TypeIcon = tone.icon;


  return (
    <div className={`${card} flex shrink-0 flex-wrap items-start gap-2 p-2`}>
      <fieldset disabled={locked} className="flex min-w-0 flex-1 flex-wrap gap-2">
        <Group label={t("sales.doc.group")} className="min-w-[480px] flex-[3.4]">
          <Tab icon={ReceiptText} label={t("sales.doc.tab.doc")} />
          <Cell
            className={`min-w-[132px] flex-[1.15] ${tone.cell}`}
            caption={
              <span className={`flex items-center gap-1 font-semibold ${tone.caption}`} title={t("sales.type.hint")}>
                <TypeIcon size={12} strokeWidth={2.6} />
                {t(`sales.type.${type}`)}
              </span>
            }
          >
            {/* Issued by the server on the first save: shown, never typed. */}
            <span className="flex items-center gap-1.5" title={t("sales.doc.auto")}>
              <input
                aria-label={t("sales.doc.no")}
                value={inv.docNo}
                placeholder="—"
                readOnly
                disabled
                tabIndex={-1}
                className={`${value} font-bold tracking-wide tabular-nums placeholder:text-stone-400 ${tone.value}`}
              />
              <Lock size={12} aria-hidden className={`shrink-0 opacity-60 ${tone.caption}`} />
            </span>
          </Cell>
          <Cell caption={t("sales.doc.date")} className="min-w-[132px] flex-1">
            <input
              type="date"
              value={inv.date}
              onChange={(e) => onField("date", e.target.value)}
              className={`${value} text-ink tabular-nums disabled:text-stone-600 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-50 disabled:[&::-webkit-calendar-picker-indicator]:hidden`}
            />
          </Cell>
          <Cell caption="Nhân viên phụ trách" className="min-w-[180px] flex-1">
            <EmployeeSelect compact value={inv.employeeId} name={inv.employeeId || inv.id ? inv.staff : undefined} disabled={locked} onChange={v => onField("employeeId", v)} />
          </Cell>
        </Group>

        <Group label={t("sales.doc.method")} className="min-w-[230px] flex-[1.7]">
          <Tab icon={Handshake} label={t("sales.doc.tab.method")} />
          <Cell caption={<Side side="sell" label={t("sales.doc.side.sell")} />}>
            <Select label={t("sales.method.sell")} value={inv.saleMethod} options={saleMethods} blank={!inv.saleMethod} onChange={(v) => onField("saleMethod", v)} />
          </Cell>
          <Cell caption={<Side side="buy" label={t("sales.doc.side.buy")} />}>
            <Select label={t("sales.method.buy")} value={inv.buyMethod} options={buyMethods} blank={!inv.buyMethod} onChange={(v) => onField("buyMethod", v)} />
          </Cell>
        </Group>

        <Group label={t("sales.doc.store")} className="min-w-[230px] flex-[1.7]">
          <Tab icon={Warehouse} label={t("sales.doc.tab.store")} />
          <Cell caption={<Side side="sell" label={t("sales.doc.side.sell")} />}>
            <Select label={t("sales.store.sell")} value={inv.sellStore} options={stores} blank={!inv.sellStore} onChange={(v) => onField("sellStore", v)} />
          </Cell>
          <Cell caption={<Side side="buy" label={t("sales.doc.side.buy")} />}>
            <Select label={t("sales.store.buy")} value={inv.buyStore} options={stores} blank={!inv.buyStore} onChange={(v) => onField("buyStore", v)} />
          </Cell>
        </Group>
      </fieldset>

      <PriceBoard />
    </div>
  );
}

/** One block of joined cells. Ivory while nothing in it can be edited. */
function Group({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${BLOCK} flex min-w-0 divide-x divide-line/80 overflow-hidden rounded-md border border-line bg-ivory/60 transition-colors has-[:enabled]:bg-white ${className}`}
    >
      {children}
    </div>
  );
}

/** A captioned cell; the whole cell is the label, so a click anywhere focuses the field. */
function Cell({ caption, className = "flex-1", children }: { caption: ReactNode; className?: string; children: ReactNode }) {
  return (
    <label
      className={`relative flex min-w-0 flex-col justify-center gap-0.5 px-3 py-1 transition-colors focus-within:bg-gold/10 focus-within:shadow-[inset_0_-2px_0_var(--color-gold)] has-[:enabled]:cursor-pointer has-[:enabled]:hover:bg-gold/5 ${className}`}
    >
      <span className="shrink-0 truncate text-[11px] leading-4 text-stone-500">{caption}</span>
      {children}
    </label>
  );
}

/** Gold head on the left edge of a block: an icon over a short name. */
function Tab({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span aria-hidden className="flex min-w-10 shrink-0 flex-col items-center justify-center gap-0.5 bg-gold/20 px-1.5 text-[10px] font-bold tracking-wide text-gold-deep uppercase">
      <Icon size={15} strokeWidth={2.4} />
      {label}
    </span>
  );
}

/** Caption of a sell / buy cell: the arrow keeps the line-badge colors (sold = emerald, bought = sky). */
function Side({ side, label }: { side: "sell" | "buy"; label: string }) {
  const Icon = side === "sell" ? ArrowUpRight : ArrowDownLeft;
  return (
    <span className="flex items-center gap-1">
      <Icon size={12} strokeWidth={2.6} className={side === "sell" ? "text-emerald-600" : "text-sky-600"} />
      {label}
    </span>
  );
}

function Select({ label, value: v, options, blank, onChange }: { label?: string; value: string; options: Option[]; blank?: boolean; onChange: (v: string) => void }) {
  return (
    <span className="relative flex w-full min-w-0 items-center">
      <select
        aria-label={label}
        value={v}
        onChange={(e) => onChange(e.target.value)}
        className={`${value} peer cursor-pointer appearance-none truncate pr-5 text-ink disabled:text-stone-600`}
      >
        {blank && <option value="" />}
        {options.map((o) =>
          typeof o === "string" ? (
            <option key={o}>{o}</option>
          ) : (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ),
        )}
      </select>
      <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-0 text-stone-400 peer-disabled:hidden" />
    </span>
  );
}

/** The two main prices at a glance; the full board (read-only) drops down. */
function PriceBoard() {
  const { t } = useTranslation();
  const board = usePriceBoard();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const main = board.types.filter((g) => g.id === "9999" || g.id === "18k");
  const show = (v: number) => (v > 0 ? fmtMoney(v / 1000) : "—");

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        title={t("sales.price.compact")}
        className={`${BLOCK} group flex items-stretch divide-x divide-gold/25 overflow-hidden rounded-md border text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold ${
          open ? "border-gold bg-gold/15" : "border-gold/40 bg-gold/[0.07] hover:border-gold hover:bg-gold/12"
        }`}
      >
        <Tab icon={TrendingUp} label={t("sales.price.tab")} />
        {main.map((g) => (
          <span key={g.id} className={`flex-col justify-center gap-1 px-3 ${g.id === "9999" ? "flex" : "hidden min-[1440px]:flex"}`}>
            <span className="flex items-baseline gap-1.5 text-[11px] leading-none whitespace-nowrap">
              <span className="font-bold text-gold-deep">{g.label}</span>
              <span className="text-stone-500">{t("sales.price.pair")}</span>
            </span>
            <span className="flex items-baseline gap-1 text-sm leading-5 whitespace-nowrap tabular-nums">
              <span className="text-stone-600">{show(g.buy)}</span>
              <span className="text-stone-300">/</span>
              <span className="font-bold text-ink">{show(g.sell)}</span>
            </span>
          </span>
        ))}
        <span className="flex items-center px-2">
          <ChevronDown size={15} className={`text-gold-deep transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("sales.price.title")}
          className="animate-popover-in absolute top-full right-0 z-40 mt-1.5 w-[400px] origin-top-right overflow-hidden rounded-xl border border-line bg-paper shadow-[0_24px_60px_-20px_rgb(19_41_75/0.5)]"
        >
          <div className="flex items-baseline justify-between border-b border-line px-4 py-2.5">
            <p className="text-sm font-semibold text-ink">{t("sales.price.title")}</p>
            <p className="text-[11px] text-stone-500">{t("sales.price.unit")}</p>
          </div>
          <table className="mb-1.5 w-full table-fixed text-sm">
            <colgroup>
              <col className="w-[112px]" />
              <col />
              <col />
            </colgroup>
            <thead>
              <tr className="text-[11px] tracking-[0.08em] text-stone-500 uppercase">
                <th className="px-4 py-1.5 text-left font-medium">{t("sales.price.kind")}</th>
                <th className="px-4 py-1.5 text-right font-medium">{t("sales.price.buy")}</th>
                <th className="px-4 py-1.5 text-right font-medium">{t("sales.price.sell")}</th>
              </tr>
            </thead>
            <tbody>
              {board.types.map((g) => (
                <tr key={g.id} className="border-t border-line/60">
                  <td className="px-4 py-1.5 font-semibold text-gold-deep">{g.label}</td>
                  <td className="px-4 py-1.5 text-right text-stone-600 tabular-nums">{g.buy > 0 ? fmtMoney(g.buy) : "—"}</td>
                  <td className="px-4 py-1.5 text-right font-semibold text-ink tabular-nums">{g.sell > 0 ? fmtMoney(g.sell) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>

        </div>
      )}
    </div>
  );
}
