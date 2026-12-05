import type { ReactNode } from "react";
import { card } from "../../features/sales/components/ui";

/**
 * Ô số tổng ở đầu trang (Tồn kho, Thu chi…): icon tròn, nhãn chữ hoa nhỏ, con số lớn.
 * `strong`: ô chính (viền vàng); `valueClass`: màu riêng cho con số (vd. thu xanh, chi đỏ).
 */
export default function StatTile({ icon, label, value, unit, strong, valueClass = "text-ink" }: {
  icon: ReactNode;
  label: string;
  value: string;
  unit?: string;
  strong?: boolean;
  valueClass?: string;
}) {
  return (
    <div className={`${card} flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 ${strong ? "border-gold/50 bg-gold/[0.06]" : ""}`}>
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${strong ? "bg-gold/25 text-gold-deep" : "bg-ivory text-stone-500"}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-stone-500 uppercase">{label}</p>
        <p className={`truncate text-xl leading-tight font-bold tabular-nums ${valueClass}`}>
          {value}
          {unit && <span className="ml-1 text-sm font-medium text-stone-400">{unit}</span>}
        </p>
      </div>
    </div>
  );
}
