import { PackageOpen, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { goldWeight, lineAmount, type Totals } from "../lib/calc";
import { fmtMoney, fmtNumber, fmtWeight } from "../lib/format";
import { IconActionNew } from "../../../components/icons/ActionIcons";
import { boardPrice, getGoldType, usePriceBoard } from "../lib/prices";
import type { InvoiceLine, LineKind } from "../lib/types";
import NumberInput from "./NumberInput";

interface LinesTableProps {
  lines: InvoiceLine[];
  totals: Totals;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<InvoiceLine>) => void;
  onRemove: (id: string) => void;
  /** Locked before "Thêm mới": the empty state says how to start. */
  locked: boolean;
}

const KIND: Record<LineKind, { badge: string; stripe: string; amount: string }> = {
  sell: { badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", stripe: "bg-emerald-500", amount: "text-ink" },
  buy: { badge: "bg-sky-50 text-sky-700 ring-sky-200", stripe: "bg-sky-500", amount: "text-sky-700" },
};

const cellInput =
  "h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-sm text-ink outline-none hover:border-line hover:bg-white focus:border-gold focus:bg-white focus:ring-2 focus:ring-gold/25 disabled:cursor-default disabled:hover:border-transparent disabled:hover:bg-transparent";
const cellSelect = `${cellInput} appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' fill='none' stroke='%23a87a1f' stroke-width='1.6'%3E%3Cpath d='m2 3.5 3 3 3-3'/%3E%3C/svg%3E")] bg-[length:10px] bg-[right_0.3rem_center] bg-no-repeat pr-4`;
const th = "sticky top-0 z-10 bg-ivory px-2 py-2 text-[11px] font-semibold tracking-[0.06em] whitespace-nowrap text-stone-500 uppercase";
const num = "px-2 text-right tabular-nums";

/** The invoice lines. Weights are in chỉ; editable cells look like text until hovered. */
export default function LinesTable({ lines, totals, selectedId, onSelect, onUpdate, onRemove, locked }: LinesTableProps) {
  const { t } = useTranslation();

  return (
    <div className="relative min-h-0 flex-1 overflow-auto">
      {/* h-full + the spacer row below keep the totals row at the bottom of the panel even with few lines. */}
      <table className="h-full w-full min-w-[880px] table-fixed border-separate border-spacing-0 text-sm">
        {/* Proportional widths: every column grows with the window, not only the product name. */}
        <colgroup>
          <col className="w-8" />
          <col />
          <col className="w-[7.5%]" />
          <col className="w-[5%]" />
          <col className="w-[8%]" />
          <col className="w-[7%]" />
          <col className="w-[8%]" />
          <col className="w-[10.5%]" />
          <col className="w-[9%]" />
          <col className="w-[8%]" />
          <col className="w-[11%]" />
          <col className="w-8" />
        </colgroup>
        <thead>
          <tr>
            <th className={`${th} text-center`}>#</th>
            <th className={`${th} text-left`}>{t("sales.col.name")}</th>
            <th className={`${th} text-center`}>{t("sales.col.karat")}</th>
            <th className={`${th} text-right`}>{t("sales.col.qty")}</th>
            <th className={`${th} text-right`}>{t("sales.col.weight")}</th>
            <th className={`${th} text-right`}>{t("sales.col.stone")}</th>
            <th className={`${th} text-right`}>{t("sales.col.gold")}</th>
            <th className={`${th} text-right`}>{t("sales.col.price")}</th>
            <th className={`${th} text-right`}>{t("sales.col.labor")}</th>
            <th className={`${th} text-right`}>{t("sales.col.stoneFee")}</th>
            <th className={`${th} text-right`}>{t("sales.col.amount")}</th>
            <th className={th} />
          </tr>
        </thead>

        <tbody>
          {lines.map((l, i) => (
            <Row
              key={l.id}
              line={l}
              index={i + 1}
              selected={l.id === selectedId}
              onSelect={() => onSelect(l.id)}
              onUpdate={(patch) => onUpdate(l.id, patch)}
              onRemove={() => onRemove(l.id)}
            />
          ))}
          {lines.length > 0 && (
            <tr aria-hidden className="h-full">
              <td colSpan={12} className="p-0" />
            </tr>
          )}
        </tbody>

        {lines.length > 0 && (
          <tfoot>
            <tr className="font-semibold text-ink [&>td]:sticky [&>td]:bottom-0 [&>td]:border-t-2 [&>td]:border-line [&>td]:bg-ivory [&>td]:py-2">
              <td />
              <td className="px-2 text-left whitespace-nowrap">
                {t("sales.lines.total")} <span className="font-normal text-stone-500">· {t("sales.lines.count", { count: lines.length })}</span>
              </td>
              <td />
              <td className={num}>{fmtNumber(totals.qty)}</td>
              <td className={num}>{fmtWeight(totals.weight)}</td>
              <td className={num}>{fmtWeight(totals.stoneWeight)}</td>
              <td className={`${num} text-gold-deep`}>{fmtWeight(totals.goldWeight)}</td>
              <td />
              <td className={num}>{fmtMoney(totals.labor)}</td>
              <td className={num}>{fmtMoney(totals.stoneFee)}</td>
              <td className={num}>{fmtMoney(totals.sell - totals.buy)}</td>
              <td />
            </tr>
          </tfoot>
        )}
      </table>

      {lines.length === 0 && <EmptyState locked={locked} />}
    </div>
  );
}

function Row({
  line: l,
  index,
  selected,
  onSelect,
  onUpdate,
  onRemove,
}: {
  line: InvoiceLine;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onUpdate: (patch: Partial<InvoiceLine>) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const k = KIND[l.kind];
  // Tagged pieces carry their weights on the tag; bought-in gold is weighed at the counter.
  const weighed = l.kind === "buy";
  const amount = lineAmount(l);
  const missingWeight = weighed && l.weight === 0;
  // Subscribing here re-renders the row when the price board changes (off-board marker, karat list).
  const { types } = usePriceBoard();
  const board = boardPrice(l, types);
  const offBoard = l.price !== board;

  return (
    <tr
      onClick={onSelect}
      aria-selected={selected}
      className={`group cursor-default [&>td]:border-b [&>td]:border-line/70 [&>td]:py-1 ${
        selected ? "[&>td]:bg-gold/10" : "hover:[&>td]:bg-white"
      }`}
    >
      <td className="relative text-center text-xs text-stone-400 tabular-nums">
        <span aria-hidden className={`absolute inset-y-0 left-0 w-[3px] ${k.stripe} ${selected ? "" : "opacity-60"}`} />
        {index}
      </td>
      <td className="max-w-0 px-2">
        <p className="truncate font-medium text-ink" title={l.name}>
          {l.name}
        </p>
        <p className="flex items-center gap-1.5 truncate text-xs text-stone-500 tabular-nums">
          <span className={`rounded px-1 text-[10px] leading-4 font-semibold ring-1 ring-inset ${k.badge}`}>{t(`sales.kind.${l.kind}`)}</span>
          {l.code}
          {l.subCode && <span className="text-stone-400"> · {l.subCode}</span>}
        </p>
      </td>
      <td className="px-1">
        {weighed ? (
          <select
            aria-label={t("sales.col.karat")}
            value={l.goldType}
            onChange={(e) => onUpdate({ goldType: e.target.value, price: getGoldType(e.target.value).buy })}
            className={`${cellSelect} font-semibold text-gold-deep`}
          >
            {types.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        ) : (
          <span className="block text-center font-semibold text-gold-deep">{getGoldType(l.goldType).label}</span>
        )}
      </td>
      <td className="px-1">
        <NumberInput kind="int" label={t("sales.col.qty")} value={l.qty} onCommit={(qty) => onUpdate({ qty: Math.max(1, qty) })} className={cellInput} />
      </td>
      <td className="px-1">
        {weighed ? (
          <NumberInput
            kind="weight"
            label={t("sales.col.weight")}
            value={l.weight}
            onCommit={(weight) => onUpdate({ weight })}
            autoFocus={missingWeight && selected}
            className={`${cellInput} ${missingWeight ? "border-amber-400! bg-amber-50!" : ""}`}
          />
        ) : (
          <p className={num}>{fmtWeight(l.weight)}</p>
        )}
      </td>
      <td className="px-1">
        {weighed ? (
          <NumberInput kind="weight" label={t("sales.col.stone")} value={l.stoneWeight} onCommit={(stoneWeight) => onUpdate({ stoneWeight })} className={cellInput} />
        ) : (
          <p className={`${num} text-stone-500`}>{l.stoneWeight ? fmtWeight(l.stoneWeight) : "—"}</p>
        )}
      </td>
      <td className={`${num} font-medium text-gold-deep`}>{fmtWeight(goldWeight(l))}</td>
      <td className="px-1">
        {/* Editable per line; a typed price that differs from the board is shown in amber (tooltip: board price). */}
        <NumberInput
          kind="money"
          label={offBoard ? `${t("sales.col.price")} — ${t("sales.line.offBoard", { price: fmtMoney(board) })}` : t("sales.col.price")}
          value={l.price}
          onCommit={(price) => onUpdate({ price })}
          className={`${cellInput} ${offBoard ? "font-semibold text-amber-700 underline decoration-amber-400 decoration-dotted underline-offset-4" : ""}`}
        />
      </td>
      <td className="px-1">
        {l.kind === "buy" ? (
          <p className={`${num} text-stone-300`}>—</p>
        ) : (
          <NumberInput kind="money" label={t("sales.col.labor")} value={l.labor} onCommit={(labor) => onUpdate({ labor })} className={cellInput} />
        )}
      </td>
      <td className="px-1">
        {l.kind === "sell" ? (
          <NumberInput kind="money" label={t("sales.col.stoneFee")} value={l.stoneFee} onCommit={(stoneFee) => onUpdate({ stoneFee })} className={cellInput} />
        ) : (
          <p className={`${num} text-stone-300`}>—</p>
        )}
      </td>
      <td className={`${num} font-semibold ${k.amount}`}>
        {l.kind === "buy" && amount > 0 ? "−" : ""}
        {fmtMoney(amount)}
      </td>
      <td className="text-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={t("sales.line.remove")}
          title={t("sales.line.remove")}
          className={`rounded p-1 text-stone-400 outline-none disabled:invisible hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-red-300 ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <X size={15} />
        </button>
      </td>
    </tr>
  );
}

function EmptyState({ locked }: { locked: boolean }) {
  const { t } = useTranslation();
  if (locked)
    return (
      <div className="absolute inset-x-0 top-10 bottom-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-ivory ring-1 ring-line">
          <IconActionNew size={28} />
        </span>
        <p className="mt-1 font-semibold text-ink">{t("sales.locked.title")}</p>
        <p className="flex items-center gap-1.5 text-sm text-stone-500">
          {t("sales.locked.body")}
        </p>
      </div>
    );
  return (
    <div className="absolute inset-x-0 top-10 bottom-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-ivory ring-1 ring-line">
        <PackageOpen size={26} strokeWidth={1.6} className="text-gold-deep" />
      </span>
      <p className="mt-1 font-semibold text-ink">{t("sales.empty.title")}</p>
      <p className="max-w-sm text-sm text-stone-500">{t("sales.empty.body")}</p>
    </div>
  );
}
