/** Kiểu chung của các biểu đồ Recharts trên trang Tổng quan: trục, lưới, ô tooltip, chú giải. */

/** Tỷ lệ khung biểu đồ đường / cột (rộng : cao), giữ như bản vẽ cũ 760 × 246. */
export const CHART_ASPECT = 760 / 246;
export const CHART_MARGIN = { top: 14, right: 14, bottom: 4, left: 0 };
export const Y_AXIS_WIDTH = 56;

export const AXIS = {
  tick: { fontSize: 10, fill: "#78716C" },
  axisLine: false,
  tickLine: false,
} as const;
export const GRID = { stroke: "#E4DACB", vertical: false } as const;
/** Viền trắng quanh chấm trên đường. */
export const DOT_STROKE = "#FFFDF8";

export interface TooltipRow {
  name: string;
  color: string;
  value: string;
}

/** Ô nổi khi rê chuột: tiêu đề, các dòng (chấm màu · tên · giá trị), dòng phụ. */
export function ChartTooltip({ title, rows, hint, square }: { title: string; rows: TooltipRow[]; hint?: string; square?: boolean }) {
  return (
    <div className="pointer-events-none rounded-md border border-line bg-white/95 px-2 py-1.5 shadow-sm">
      <p className="mb-0.5 whitespace-nowrap text-[10px] font-medium text-stone-500">{title}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ink">
          <span className={`size-1.5 ${square ? "rounded-sm" : "rounded-full"}`} style={{ backgroundColor: r.color }} />
          {r.name}
          <span className="ml-auto pl-2 font-semibold tabular-nums">{r.value}</span>
        </p>
      ))}
      {hint && <p className="whitespace-nowrap text-[10px] text-stone-400">{hint}</p>}
    </div>
  );
}

/** Chú giải phía trên biểu đồ. */
export function ChartLegend({ items, square }: { items: { name: string; color: string }[]; square?: boolean }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
      {items.map((s) => (
        <span key={s.name} className="flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
          <span className={`size-2 ${square ? "rounded-sm" : "rounded-full"}`} style={{ backgroundColor: s.color }} />
          {s.name}
        </span>
      ))}
    </div>
  );
}
