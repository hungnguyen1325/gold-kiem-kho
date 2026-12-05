import { Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Ô tìm kiếm trên thanh tiêu đề trang danh mục; Esc để xóa. */
export default function SearchBox({ value, onChange, placeholder, className = "" }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  const { t } = useTranslation();
  return (
    <label
      className={`flex h-9 max-w-[340px] min-w-[120px] flex-1 items-center gap-2 rounded-md border border-line bg-white px-2.5 transition-colors focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 hover:border-stone-300 ${className}`}
    >
      <Search size={16} className="shrink-0 text-stone-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        placeholder={placeholder}
        aria-label={placeholder}
        spellCheck={false}
        className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-stone-400"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label={t("common.search.clear")} className="rounded p-0.5 text-stone-400 hover:text-ink">
          <X size={14} />
        </button>
      )}
    </label>
  );
}
