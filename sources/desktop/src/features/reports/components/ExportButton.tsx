import { FileSpreadsheet } from "lucide-react";

/** Nút xuất Excel dùng chung trong các báo cáo. */
export default function ExportButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors outline-none hover:border-gold hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/40"
    >
      <FileSpreadsheet size={13} />
      {label}
    </button>
  );
}
