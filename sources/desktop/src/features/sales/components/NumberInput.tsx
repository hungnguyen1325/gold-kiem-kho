import { useState, type KeyboardEvent } from "react";
import { fmtMoney, fmtNumber, fmtWeight, parseNumber } from "../lib/format";

interface NumberInputProps {
  value: number;
  kind: "money" | "weight" | "int";
  onCommit: (value: number) => void;
  label: string;
  className?: string;
  disabled?: boolean;
  /** Commit on every keystroke instead of on blur / Enter (totals update live). */
  live?: boolean;
  autoFocus?: boolean;
}

const show = (n: number, kind: NumberInputProps["kind"]) =>
  n === 0 ? "" : kind === "money" ? fmtMoney(n) : kind === "weight" ? fmtWeight(n) : fmtNumber(n);

/** Right-aligned number field: formatted at rest, raw while typing. Enter commits, Escape reverts. */
export default function NumberInput({ value, kind, onCommit, label, className = "", disabled, live, autoFocus }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const n = parseNumber(draft, kind);
    if (n !== value) onCommit(n);
    setDraft(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      commit();
      e.currentTarget.blur();
    } else if (e.key === "Escape") {
      setDraft(null);
      e.currentTarget.blur();
    }
  };

  return (
    <input
      type="text"
      inputMode={kind === "weight" ? "decimal" : "numeric"}
      aria-label={label}
      title={label}
      placeholder="0"
      disabled={disabled}
      autoFocus={autoFocus}
      value={draft ?? show(value, kind)}
      onFocus={(e) => {
        setDraft(show(value, kind));
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => {
        // Money: re-group thousands as the cashier types ("1500000" → "1.500.000").
        const text = kind === "money" && e.target.value.trim() ? fmtMoney(parseNumber(e.target.value, "money")) : e.target.value;
        setDraft(text);
        if (live) onCommit(parseNumber(text, kind));
      }}
      onBlur={commit}
      onKeyDown={onKeyDown}
      className={`text-right tabular-nums ${className}`}
    />
  );
}
