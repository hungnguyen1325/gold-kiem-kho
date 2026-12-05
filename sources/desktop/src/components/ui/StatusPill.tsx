/** Màu của viên trạng thái. */
export type PillTone = "success" | "warning" | "muted";

const TONE: Record<PillTone, { pill: string; dot: string }> = {
  success: { pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  warning: { pill: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  muted: { pill: "bg-stone-100 text-stone-500 ring-stone-200", dot: "bg-stone-400" },
};

/**
 * Viên trạng thái có chấm màu (vd. "Đang hoạt động"). Không bao giờ rộng hơn ô chứa nó:
 * chữ tự rút gọn thành "…", nên viền không bị cắt khi đặt trong ô bảng hẹp.
 */
export default function StatusPill({ tone, children }: { tone: PillTone; children: string }) {
  const c = TONE[tone];
  return (
    <span title={children} className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 align-middle text-xs font-medium ring-1 ring-inset ${c.pill}`}>
      <span className={`size-1.5 shrink-0 rounded-full ${c.dot}`} />
      <span className="truncate">{children}</span>
    </span>
  );
}
