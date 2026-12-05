import type { ReactNode } from "react";
import { Plus } from "lucide-react";

/** Nút chính màu vàng ("+ Thêm …") trên thanh tiêu đề trang danh mục. */
export default function AddButton({ onClick, disabled, title, icon, children }: { onClick: () => void; disabled?: boolean; title?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="ml-1 flex h-9 items-center gap-1.5 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-gold/50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
    >
      {icon ?? <Plus size={17} strokeWidth={2.4} />}
      {children}
    </button>
  );
}
