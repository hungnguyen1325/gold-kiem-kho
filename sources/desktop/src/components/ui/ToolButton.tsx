import type { ReactNode } from "react";

/** Nút chữ + icon trên thanh công cụ của trang danh mục (Sửa, Xóa…). `danger`: nền đỏ (đang chờ xác nhận xóa). */
export default function ToolButton({ onClick, disabled, danger, title, children }: { onClick: () => void; disabled?: boolean; danger?: boolean; title: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 ${
        danger ? "bg-red-600 text-white" : "text-stone-700 hover:bg-ivory hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
