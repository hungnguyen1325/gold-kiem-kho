import { useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Clock, CornerDownLeft, IdCard, Phone, Plus, UserRound, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { findCustomer } from "../lib/reference";
import type { Customer } from "../lib/types";
import CustomerDialog from "./CustomerDialog";
import { card, Field, inputBase } from "./ui";

interface CustomerCardProps {
  customer: Customer | null;
  onCustomer: (c: Customer | null) => void;
  note: string;
  onNote: (value: string) => void;
  /** Enter on a phone / ID card number that matches no customer. */
  onNotFound: (query: string) => void;
  /** Opened from outside with F9. */
  addOpen: boolean;
  onAddOpen: (open: boolean) => void;
  onAdded: (c: Customer) => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

/** Customer and note, on one row. */
export default function CustomerCard(p: CustomerCardProps) {
  const { t } = useTranslation();
  const ids = { note: useId(), customer: useId() };

  return (
    <section aria-label={t("sales.customer")} className={`${card} grid shrink-0 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3 p-3`}>
      <Field label={t("sales.customer")} htmlFor={ids.customer}>
        <CustomerPicker {...p} inputId={ids.customer} />
      </Field>
      <Field label={t("sales.note")} htmlFor={ids.note}>
        <input
          id={ids.note}
          value={p.note}
          onChange={(e) => p.onNote(e.target.value)}
          placeholder={t("sales.note.placeholder")}
          className={inputBase}
        />
      </Field>
    </section>
  );
}

function CustomerPicker({
  customer,
  onCustomer,
  addOpen,
  onAddOpen,
  onAdded,
  onNotFound,
  searchRef,
  inputId,
}: CustomerCardProps & { inputId: string }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  /** With a customer chosen, the chip is shown until the cashier clicks it to look up another one. */
  const [editing, setEditing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Exact phone / ID card lookup on Enter: no search-as-you-type list.
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!query.trim()) return;
      const found = findCustomer(query);
      if (found) {
        onCustomer(found);
        setQuery("");
        setEditing(false);
      } else {
        onNotFound(query.trim());
        e.currentTarget.select();
      }
    } else if (e.key === "Escape") {
      setQuery("");
      setEditing(false);
    }
  };

  return (
    <div ref={ref} className="relative flex gap-1.5">
      {customer && !editing ? (
        <div className="flex h-9 min-w-0 flex-1 items-center rounded-md border border-gold/60 bg-gold/10 text-sm hover:border-gold">
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              requestAnimationFrame(() => searchRef.current?.focus());
            }}
            title={t("sales.customer.change")}
            className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-l-md pl-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-default"
          >
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-gold">
              {customer.name.split(" ").pop()?.[0]}
            </span>
            <span className="max-w-[45%] shrink-0 truncate font-semibold text-ink">{customer.name}</span>
            <span className="flex min-w-0 items-center gap-1 truncate text-stone-600 tabular-nums">
              <Phone size={12} className="shrink-0" /> {customer.phone}
            </span>
            {customer.idCard && (
              <span className="hidden shrink-0 items-center gap-1 text-stone-600 tabular-nums 2xl:flex">
                <IdCard size={13} /> {customer.idCard}
              </span>
            )}
            <span className="flex-1" />
            <span
              className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                customer.purchasesToday > 0 ? "bg-amber-100 text-amber-800" : "bg-white text-stone-500"
              }`}
            >
              <Clock size={11} />
              {customer.purchasesToday > 0
                ? t("sales.customer.today", { count: customer.purchasesToday, time: customer.lastPurchase })
                : t("sales.customer.firstToday")}
            </span>
          </button>
          <button
            type="button"
            aria-label={t("sales.customer.walkIn")}
            title={t("sales.customer.walkIn")}
            onClick={() => onCustomer(null)}
            className="mx-1 rounded p-1 text-stone-400 outline-none hover:bg-white hover:text-red-600 focus-visible:ring-2 focus-visible:ring-gold/40 disabled:invisible"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <div className="relative min-w-0 flex-1">
          <UserRound size={15} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-stone-400" />
          <input
            ref={searchRef}
            id={inputId}
            inputMode="numeric"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            // Leaving the box without a new lookup keeps the current customer.
            onBlur={() => !query.trim() && setEditing(false)}
            placeholder={`${t("sales.customer.walkIn")} — ${t("sales.customer.placeholder")}`}
            className={`${inputBase} pr-16 pl-8 tabular-nums`}
          />
          <span className="pointer-events-none absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1 text-xs text-stone-400">
            <CornerDownLeft size={13} /> Enter
          </span>
        </div>
      )}

      <button
        type="button"
        // Opens only: a click outside the form (this button included) already closes it.
        onClick={() => onAddOpen(true)}
        title={t("sales.customer.add")}
        aria-label={t("sales.customer.add")}
        aria-expanded={addOpen}
        className={`flex size-9 shrink-0 items-center justify-center rounded-md border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/40 ${
          addOpen ? "border-ink bg-ink text-gold" : "border-line bg-white text-gold-deep hover:border-gold hover:bg-gold/10"
        } disabled:pointer-events-none disabled:opacity-40`}
      >
        <Plus size={18} strokeWidth={2.4} />
      </button>


      {addOpen && (
        <CustomerDialog
          lookup={query}
          onClose={() => onAddOpen(false)}
          onSave={(c) => {
            setQuery("");
            onAdded(c);
          }}
          onUseExisting={(c) => {
            setQuery("");
            onAddOpen(false);
            onCustomer(c);
          }}
        />
      )}
    </div>
  );
}
