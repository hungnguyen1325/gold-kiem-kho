import { fmtPercent } from "../lib/format";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

const R = 74;
const C = 2 * Math.PI * R;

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

  let offset = 0;
  const segments = slices.map((s) => {
    const length = (s.value / total) * C;
    const gap = slices.length > 1 ? 2 : 0;
    const segment = { ...s, dash: Math.max(0, length - gap), offset: -offset };
    offset += length;
    return segment;
  });

  return (
    <div className="flex h-[230px] flex-col items-center justify-center gap-5 sm:flex-row">
      <svg viewBox="0 0 200 200" className="size-40 shrink-0">
        <circle cx={100} cy={100} r={R} fill="none" stroke="#F5F0E6" strokeWidth={22} />
        {segments.map((s) => (
          <circle
            key={s.id}
            cx={100}
            cy={100}
            r={R}
            fill="none"
            stroke={s.color}
            strokeWidth={22}
            strokeDasharray={`${s.dash} ${C - s.dash}`}
            strokeDashoffset={s.offset}
            transform="rotate(-90 100 100)"
          />
        ))}
        <text x={100} y={96} textAnchor="middle" fontSize={19} fontWeight={650} fill="#13294B">
          {format(total)}
        </text>
        <text x={100} y={115} textAnchor="middle" fontSize={10} fill="#78716C">
          {centerLabel}
        </text>
      </svg>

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
