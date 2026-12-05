import { Check, ChevronDown, Store } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useDismiss from "../../../components/ui/useDismiss";
import { useBranch } from "../lib/BranchProvider";

/**
 * Nút chọn chi nhánh trên header: luôn có "Tất cả chi nhánh" (mặc định), sau đó là từng chi nhánh.
 * Tên dài bị rút gọn "…" (nút rộng tối đa 240px); rê chuột để xem tên đầy đủ.
 */
export default function BranchPicker() {
  const { t } = useTranslation();
  const { branches, selected, select, error, reload } = useBranch();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close);

  const toggle = () => {
    if (!open) void reload(); // mở menu thì tải lại, để thấy chi nhánh vừa thêm / sửa
    setOpen((v) => !v);
  };

  const pick = (id: string | null) => {
    select(id);
    close();
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        title={selected ? `${selected.name} (${selected.code})` : t("branch.select")}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        className={`flex max-w-60 min-w-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium outline-none transition-colors ${
          open ? "bg-white/25" : "bg-white/15 hover:bg-white/20"
        } focus-visible:bg-white/25`}
      >
        <Store size={16} className="shrink-0 opacity-80" />
        <span className="truncate">{selected ? selected.name : t("branch.all")}</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t("branch.select")}
          data-tauri-drag-region="false"
          className="absolute top-full left-0 z-50 mt-2 max-h-80 w-72 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 shadow-lg"
        >
          <Option label={t("branch.all")} selected={!selected} onPick={() => pick(null)} />
          {branches.length > 0 && <div aria-hidden className="my-1 h-px bg-slate-100" />}
          {branches.map((b) => (
            <Option
              key={b.id}
              label={b.name}
              hint={b.code}
              badge={b.main ? t("branch.main") : undefined}
              selected={selected?.id === b.id}
              onPick={() => pick(b.id)}
            />
          ))}
          {error && <p className="px-3 pt-1.5 pb-1 text-xs text-stone-500">{t("branch.loadError")}</p>}
        </div>
      )}
    </div>
  );
}

function Option({
  label,
  hint,
  badge,
  selected,
  onPick,
}: {
  label: string;
  hint?: string;
  badge?: string;
  selected: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      title={label}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 ${selected ? "font-medium text-slate-900" : ""}`}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">{selected && <Check size={16} className="text-gold-deep" />}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {badge && <span className="shrink-0 rounded bg-gold/15 px-1.5 py-0.5 text-[11px] font-medium text-gold-deep">{badge}</span>}
      {hint && <span className="shrink-0 text-xs text-slate-400">{hint}</span>}
    </button>
  );
}
