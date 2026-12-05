import type { ReactNode } from "react";

/** Paper card used for every block of the sales screen. */
export const card = "rounded-lg border border-line bg-paper";

export const inputBase =
  "h-9 w-full min-w-0 rounded-md border border-line bg-white px-2.5 text-sm text-ink outline-none transition-colors placeholder:text-stone-400 hover:border-stone-300 focus:border-gold focus:ring-2 focus:ring-gold/30 disabled:cursor-not-allowed disabled:border-line/70 disabled:bg-ivory/70 disabled:text-stone-500 disabled:opacity-100";

export const selectBase = `${inputBase} appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%2378716c' stroke-width='1.6'%3E%3Cpath d='m3 4.5 3 3 3-3'/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_0.6rem_center] bg-no-repeat pr-7`;

/** Small caps label above a field. */
export function Field({ label, htmlFor, children, className = "" }: { label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={htmlFor} className="shrink-0 break-words text-[11px] leading-4 font-medium tracking-[0.08em] text-stone-500 uppercase">
        {label}
      </label>
      {children}
    </div>
  );
}
