import { Cell, Pie, PieChart } from "recharts";
import { fmtPercent } from "../lib/format";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

const SIZE = 160;

/** Biểu đồ vòng cho tỷ trọng tồn kho; chú giải kèm giá trị và phần trăm. */
export default function DonutChart({
  slices,
  total,
  centerLabel,
  format,
}: {
  slices: DonutSlice[];
  total: number;
  centerLabel: string;
  format: (n: number) => string;
}) {
  if (total <= 0) return null;

  return (
    <div className="flex h-[230px] flex-col items-center justify-center gap-5 sm:flex-row">
      <div className="relative size-40 shrink-0">
        <PieChart width={SIZE} height={SIZE}>
          {/* Vòng nền, rồi các phần theo chiều kim đồng hồ từ đỉnh. */}
          <Pie data={[{ value: 1 }]} dataKey="value" innerRadius={50} outerRadius={68} fill="#F5F0E6" stroke="none" isAnimationActive={false} />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="label"
            innerRadius={50}
            outerRadius={68}
            startAngle={90}
            endAngle={-270}
            paddingAngle={slices.length > 1 ? 1.5 : 0}
            stroke="none"
          >
            {slices.map((s) => (
              <Cell key={s.id} fill={s.color} />
            ))}
          </Pie>
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[15px] leading-tight font-semibold text-ink tabular-nums">{format(total)}</span>
          <span className="text-[9px] text-stone-500">{centerLabel}</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-1.5">
        {slices.map((s) => (
          <li key={s.id} className="flex items-center gap-2 text-xs">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
            <span className="min-w-0 flex-1 truncate text-stone-600" title={s.label}>
              {s.label}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-ink">{format(s.value)}</span>
            <span className="w-11 shrink-0 text-right tabular-nums text-stone-400">{fmtPercent((s.value / total) * 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
