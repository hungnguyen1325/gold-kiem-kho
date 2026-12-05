import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { GOLD, INK, PAPER } from "../icons/BrandIcons";

/** Các phần của cây nhóm bên trái trang danh mục (nhóm chi nhánh, nhóm kho…). */

/** Một dòng của cây: thụt theo độ sâu, vạch vàng khi đang chọn; Enter / Space để chọn. */
export function Row({ depth, active, onClick, children }: { depth: number; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      style={{ paddingLeft: 6 + depth * 16 }}
      className={`relative flex h-8 cursor-pointer items-center gap-1.5 rounded-md pr-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 ${
        active ? "bg-gold/15 font-semibold text-ink" : "text-stone-700 hover:bg-ivory"
      }`}
    >
      {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gold" />}
      {children}
    </div>
  );
}

export function Chevron({ open, hidden, onClick, label }: { open: boolean; hidden: boolean; onClick: () => void; label: string }) {
  if (hidden) return <span className="w-4 shrink-0" />;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="-ml-0.5 flex size-4 shrink-0 items-center justify-center rounded text-stone-400 hover:bg-white hover:text-ink"
    >
      <ChevronRight size={14} className={`transition-transform ${open ? "rotate-90" : ""}`} />
    </button>
  );
}

/** Thư mục thương hiệu: viền navy, nền vàng (nền giấy khi đang mở). */
export function Folder({ open, active }: { open: boolean; active: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width={16} height={16} aria-hidden className="shrink-0">
      <path d="M3.4 4.6h4.2l1.6 1.8h6.6v8.8H3.4z" fill={open ? PAPER : GOLD} opacity={active ? 1 : 0.85} transform="translate(0.9 0.9)" />
      <path d="M2.5 4h4.6l1.6 1.8h7.3v9.7H2.5z" fill="none" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      {open && <path d="M2.5 8.2h13.5" stroke={INK} strokeWidth={1.1} />}
    </svg>
  );
}

export function FootBtn({ onClick, disabled, danger, title, children }: { onClick: () => void; disabled?: boolean; danger?: boolean; title: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 ${
        danger ? "bg-red-600 text-white" : "text-stone-700 hover:bg-white hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}
