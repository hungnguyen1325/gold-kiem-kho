import { useState, type MouseEvent } from "react";

export interface ColumnDatum {
  label: string;
  value: number;
  /** Dòng phụ trong tooltip (ví dụ số hóa đơn). */
  hint?: string;
}

const W = 760;
const H = 246;
const PAD = { left: 56, right: 14, top: 14, bottom: 30 };

/** Biểu đồ cột dọc, dùng cho doanh thu theo ngày. */
export default function ColumnChart({
  data,
  format,
  seriesName,
}: {
  data: ColumnDatum[];
  format: (n: number) => string;
  seriesName: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  if (n === 0) return null;

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const base = PAD.top + plotH;
  const max = Math.max(...data.map((d) => d.value), 1);
  const step = plotW / n;
  const barW = Math.min(42, step * 0.55);
  const xCenter = (i: number) => PAD.left + step * (i + 0.5);
  const yAt = (v: number) => PAD.top + (1 - v / max) * plotH;

  const grid = Array.from({ length: 5 }, (_, i) => {
    const y = PAD.top + (i / 4) * plotH;
    return { y, label: format(max - (i / 4) * max) };
  });

  const move = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.floor((vx - PAD.left) / step);
    setHover(Math.max(0, Math.min(n - 1, idx)));
  };

  const tooltipLeft = hover === null ? 0 : Math.min(88, Math.max(12, (xCenter(hover) / W) * 100));

  return (
    <div className="relative">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
        <span className="size-2 rounded-sm bg-gold" />
        {seriesName}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {grid.map((g) => (
          <g key={g.y}>
            <line x1={PAD.left} x2={W - PAD.right} y1={g.y} y2={g.y} stroke="#E4DACB" strokeWidth={1} />
            <text x={PAD.left - 8} y={g.y + 3} textAnchor="end" fontSize={10} fill="#78716C">
              {g.label}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const y = yAt(d.value);
          const active = hover === i;
          return (
            <g key={`${d.label}-${i}`}>
              <rect
                x={xCenter(i) - barW / 2}
                y={Math.min(y, base - 1)}
                width={barW}
                height={Math.max(1, base - y)}
                rx={4}
                fill={active ? "#A87A1F" : "#E2B04A"}
              />
              <text x={xCenter(i)} y={H - 9} textAnchor="middle" fontSize={10} fill="#78716C">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-7 z-10 -translate-x-1/2 rounded-md border border-line bg-white/95 px-2 py-1.5 shadow-sm"
          style={{ left: `${tooltipLeft}%` }}
        >
          <p className="whitespace-nowrap text-[10px] font-medium text-stone-500">{data[hover].label}</p>
          <p className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ink">
            <span className="size-1.5 rounded-sm bg-gold" />
            {seriesName}
            <span className="ml-auto pl-2 font-semibold tabular-nums">{format(data[hover].value)}</span>
          </p>
          {data[hover].hint && <p className="whitespace-nowrap text-[10px] text-stone-400">{data[hover].hint}</p>}
        </div>
      )}
    </div>
  );
}
