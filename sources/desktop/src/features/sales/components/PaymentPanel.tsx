import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, Banknote, Landmark } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Totals } from "../lib/calc";
import type { RefOption } from "../lib/reference";
import { fmtMoney } from "../lib/format";
import type { DiscountUnit } from "../lib/types";
import NumberInput from "./NumberInput";
import { card } from "./ui";

interface PaymentPanelProps {
  totals: Totals;
  discount: number;
  discountUnit: DiscountUnit;
  onDiscount: (value: number, unit?: DiscountUnit) => void;
  wastage: number;
  onWastage: (value: number) => void;
  onTransfer: (value: number) => void;
  bank: string;
  onBank: (bank: string) => void;
  /** Bank accounts a transfer can go to (payment methods of kind BANK). */
  banks: RefOption[];
}

/** A field that looks like a bordered input; the NumberInput inside it is borderless. */
const box =
  "flex h-8 w-[152px] items-center rounded-md border border-line bg-white transition-colors focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 hover:border-stone-300";
const bare = "h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm font-medium text-ink outline-none placeholder:text-stone-300";

const TONE = {
  due: { block: "bg-ink text-paper", amount: "text-gold", icon: ArrowDownLeft },
  refund: { block: "bg-sky-700 text-white", amount: "text-white", icon: ArrowUpRight },
  settled: { block: "bg-ivory text-stone-500 ring-1 ring-inset ring-line", amount: "text-stone-400", icon: null },
} as const;

/** Receipt-style summary: what is sold / bought, adjustments, the amount due, and how it is paid. (Saving is in the action bar.) */
export default function PaymentPanel(p: PaymentPanelProps) {
  const { t } = useTranslation();
  const s = p.totals;
  const direction = s.net > 0 ? "due" : s.net < 0 ? "refund" : "settled";
  const tone = TONE[direction];
  const DirIcon = tone.icon;

  return (
    <section aria-label={t("sales.pay.title")} className={`${card} flex shrink-0 flex-col`}>
      {/* 1 · the receipt */}
      <div className="flex flex-col px-3.5 pt-2 pb-2 text-sm">
        <Line label={t("sales.pay.sell")}>
          <Amount value={s.sell} />
        </Line>
        <Line label={t("sales.pay.buy")}>
          <Amount value={s.buy} sign="−" className="text-sky-700" />
        </Line>

        <Line label={t("sales.pay.discount")} hint={p.discountUnit === "percent" && s.discount > 0 ? `−${fmtMoney(s.discount)}` : undefined}>
          <div className={`${box} ${s.sell === 0 ? "pointer-events-none opacity-50" : ""}`}>
            <NumberInput
              kind={p.discountUnit === "percent" ? "weight" : "money"}
              label={t("sales.pay.discount")}
              value={p.discount}
              onCommit={(v) => p.onDiscount(v)}
              live
              disabled={s.sell === 0}
              className={bare}
            />
            <div role="group" aria-label={t("sales.pay.discountUnit")} className="mr-1 flex shrink-0 rounded bg-ivory p-px text-[11px] font-semibold">
              {(["amount", "percent"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  tabIndex={-1}
                  aria-pressed={p.discountUnit === u}
                  onClick={() => p.onDiscount(0, u)}
                  className={`w-[22px] rounded-[3px] py-0.5 ${p.discountUnit === u ? "bg-ink text-paper" : "text-stone-500 hover:text-ink"}`}
                >
                  {u === "amount" ? "đ" : "%"}
                </button>
              ))}
            </div>
          </div>
        </Line>

        {/* Only relevant when gold is bought in. */}
        {s.buy > 0 && (
          <Line label={t("sales.pay.wastage")}>
            <div className={box}>
              <NumberInput kind="money" label={t("sales.pay.wastage")} value={p.wastage} onCommit={p.onWastage} live className={bare} />
              <span className="mr-2.5 text-xs text-stone-400">đ</span>
            </div>
          </Line>
        )}
      </div>

      {/* 2 · the amount that matters */}
      <div className={`mx-2 rounded-lg px-3.5 py-2 ${tone.block}`}>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] uppercase opacity-85">
          {DirIcon && <DirIcon size={14} strokeWidth={2.4} />}
          {t(`sales.pay.${direction}`)}
        </p>
        <p className={`mt-0.5 text-right text-[30px] leading-none font-bold tracking-tight tabular-nums ${tone.amount}`}>
          {fmtMoney(Math.abs(s.net))}
          <span className="ml-1 text-base font-semibold opacity-70">đ</span>
        </p>
      </div>

      {/* 3 · how it is paid (or paid out) */}
      <div className="px-3.5 pt-2.5 pb-3">
        <Split totals={s} onTransfer={p.onTransfer} bank={p.bank} onBank={p.onBank} banks={p.banks} />

      </div>
    </section>
  );
}

/** Cash | transfer, side by side. Cash is whatever the transfer does not cover. */
function Split({
  totals: s,
  onTransfer,
  bank,
  onBank,
  banks,
}: {
  totals: Totals;
  onTransfer: (v: number) => void;
  bank: string;
  onBank: (b: string) => void;
  banks: RefOption[];
}) {
  const { t } = useTranslation();
  const total = Math.abs(s.net);
  const off = total === 0;
  const tile = "flex min-w-0 flex-col gap-1 rounded-md border px-2.5 py-2 transition-colors";

  return (
    <div className={off ? "pointer-events-none opacity-50" : ""}>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">{t("sales.pay.method")}</p>
        <div className="flex gap-1 text-[11px] font-medium">
          <Quick active={!off && s.transfer === 0} onClick={() => onTransfer(0)}>
            {t("sales.pay.allCash")}
          </Quick>
          <Quick active={!off && s.cash === 0} onClick={() => onTransfer(total)}>
            {t("sales.pay.allTransfer")}
          </Quick>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className={`${tile} border-line bg-ivory/60`}>
          <span className="flex items-center gap-1.5 text-xs text-stone-600">
            <Banknote size={14} className="text-emerald-600" /> {t("sales.pay.cash")}
          </span>
          <span className="truncate text-right text-[15px] font-semibold text-ink tabular-nums">{fmtMoney(s.cash)}</span>
        </div>
        <label className={`${tile} cursor-text border-line bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 hover:border-stone-300`}>
          <span className="flex items-center gap-1.5 text-xs text-stone-600">
            <Landmark size={14} className="text-sky-600" /> {t("sales.pay.transfer")}
          </span>
          <NumberInput
            kind="money"
            label={t("sales.pay.transfer")}
            // Shown capped at the amount due (cash covers the rest).
            value={s.transfer}
            onCommit={onTransfer}
            live
            disabled={off}
            className="h-[22px] w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-stone-300"
          />
          {s.transfer > 0 && (
            <select
              aria-label={t("sales.pay.bank")}
              title={t("sales.pay.bank")}
              value={bank}
              onChange={(e) => onBank(e.target.value)}
              className="-mx-1 -mb-1 h-5 min-w-0 rounded bg-transparent px-1 text-right text-[11px] font-medium text-sky-700 outline-none hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-gold/40"
            >
              {!banks.some((b) => b.value === bank) && <option value="">{t("sales.pay.pickBank")}</option>}
              {banks.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
          )}
        </label>
      </div>

    </div>
  );
}

function Quick({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded px-1.5 py-0.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 ${
        active ? "bg-ink text-paper" : "text-stone-500 hover:bg-ivory hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** One receipt line: label on the left, value / input in a single right-aligned column. */
function Line({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3 border-b border-dashed border-line/80 py-0.5 last:border-b-0">
      <span className="flex flex-col whitespace-nowrap text-stone-600">
        {label}
        {hint && <span className="text-[11px] text-stone-400 tabular-nums">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

function Amount({ value, sign = "", className = "text-ink" }: { value: number; sign?: string; className?: string }) {
  return (
    <span className={`pr-2.5 font-semibold tabular-nums ${value ? className : "text-stone-300"}`}>
      {value ? sign : ""}
      {fmtMoney(value)}
    </span>
  );
}
