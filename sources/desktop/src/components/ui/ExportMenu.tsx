import { useCallback, useRef, useState } from "react";
import { ChevronDown, FileSpreadsheet, ListChecks, Rows3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "./Toast";
import useDismiss from "./useDismiss";

export type ExportScope = "checked" | "all";

/**
 * Nút "Xuất Excel" trên thanh công cụ trang danh mục, hai lựa chọn:
 * các dòng đã tích chọn, hoặc toàn bộ danh mục.
 */
export default function ExportMenu({ checked, total, disabled, onExport }: {
  /** Số dòng đang tích chọn (0 = mục "đã tích chọn" bị khóa). */
  checked: number;
  /** Số dòng của toàn bộ danh mục. */
  total: number;
  disabled?: boolean;
  /** Ghi file, trả về đường dẫn đã lưu; lỗi ném ra thì báo bằng toast. */
  onExport: (scope: ExportScope) => Promise<string>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const run = async (scope: ExportScope) => {
    setOpen(false);
    setBusy(true);
    try {
      const path = await onExport(scope);
      toast.success(t("common.export.done", { count: scope === "checked" ? checked : total }), {
        description: <span className="break-all">{t("common.export.savedTo", { path })}</span>,
      });
    } catch (err) {
      toast.error(t("common.export.failed"), { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  const items: { scope: ExportScope; icon: typeof Rows3; label: string; count: number }[] = [
    { scope: "checked", icon: ListChecks, label: t("common.export.checked"), count: checked },
    { scope: "all", icon: Rows3, label: t("common.export.all"), count: total },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled || busy}
        title={t("common.export")}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 ${
          open ? "bg-ink text-paper" : "text-stone-700 hover:bg-ivory hover:text-ink"
        }`}
      >
        <FileSpreadsheet size={16} className={open ? "" : "text-emerald-700"} />
        {t("common.export")}
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul
          role="menu"
          className="animate-popover-in absolute top-full right-0 z-40 mt-1.5 w-60 origin-top-right overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-[0_24px_60px_-20px_rgb(19_41_75/0.5)]"
        >
          {items.map(({ scope, icon: Icon, label, count }, i) => (
            <li key={scope} role="none">
              <button
                type="button"
                role="menuitem"
                autoFocus={i === (checked ? 0 : 1)}
                disabled={count === 0}
                onClick={() => run(scope)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink outline-none hover:bg-ivory focus-visible:bg-ivory disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <Icon size={16} className="text-stone-500" />
                <span className="flex-1">{label}</span>
                <span className="text-xs text-stone-500 tabular-nums">{count}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
