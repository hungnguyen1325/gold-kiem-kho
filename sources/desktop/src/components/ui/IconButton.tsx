import type { ComponentType, ReactNode } from "react";

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;

/** `onBrand`: on the blue header. `default`: on light surfaces. */
export type Tone = "onBrand" | "default";

// Replaces the browser's default black outline; only shows for keyboard focus.
export const focusRing: Record<Tone, string> = {
  onBrand: "outline-none focus-visible:ring-2 focus-visible:ring-white/70",
  default: "outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
};

const toneClass: Record<Tone, string> = {
  onBrand: "text-white/90 hover:bg-white/15 hover:text-white active:bg-white/25",
  default: "text-slate-600 hover:bg-slate-900/5 hover:text-slate-900 active:bg-slate-900/10",
};

export interface IconButtonProps {
  icon: IconType;
  label: string;
  tone?: Tone;
  size?: "sm" | "md";
  badge?: ReactNode;
  onClick?: () => void;
  className?: string;
}

export default function IconButton({
  icon: Icon,
  label,
  tone = "default",
  size = "md",
  badge,
  onClick,
  className = "",
}: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`relative flex shrink-0 items-center justify-center rounded-lg transition-colors ${
        size === "md" ? "size-9" : "size-7"
      } ${toneClass[tone]} ${focusRing[tone]} ${className}`}
    >
      <Icon size={size === "md" ? 20 : 16} strokeWidth={1.75} />
      {badge !== undefined && (
        <span className="pointer-events-none absolute -top-0.5 -right-1 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] leading-[18px] font-semibold text-white ring-2 ring-brand">
          {badge}
        </span>
      )}
    </button>
  );
}
