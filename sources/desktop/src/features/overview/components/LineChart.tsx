import { useState, type MouseEvent } from "react";

export interface LineSeries {
  name: string;
  color: string;
}

export interface LinePoint {
  /** Tooltip: "05/12/2026 14:05" */
  label: string;
  /** Trục ngang: "05/12" */
  tick: string;
  /** Một giá trị cho mỗi series, cùng thứ tự. */
  values: number[];
}

const W = 760;
const H = 246;
const PAD = { left: 56, right: 14, top: 14, bottom: 30 };

/** Biểu đồ đường nhiều series, dùng cho biến động giá mua vào / bán ra. */
export default function LineChart({
  points,
  series,
  format,
}: {
  points: LinePoint[];
  series: LineSeries[];
  format: (n: number) => string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = points.length;
  if (n === 0) return null;

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const values = points.flatMap((p) => p.values);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const pad = Math.abs(min) * 0.08 || 1;
    min -= pad;
    max += pad;
  }

  const xAt = (i: number) => (n === 1 ? PAD.left + plotW / 2 : PAD.left + (i / (n - 1)) * plotW);
  const yAt = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * plotH;

  const grid = Array.from({ length: 5 }, (_, i) => ({
    y: PAD.top + (i / 4) * plotH,
    label: format(max - (i / 4) * (max - min)),
  }));

  const tickCount = Math.min(n, 5);
  const tickIndexes = Array.from(
    new Set(Array.from({ length: tickCount }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, tickCount - 1)))),
  );

  const move = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    const raw = n === 1 ? 0 : Math.round(((vx - PAD.left) / plotW) * (n - 1));
    setHover(Math.max(0, Math.min(n - 1, raw)));
  };

  const linePath = (si: number) =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)} ${yAt(p.values[si]).toFixed(1)}`).join(" ");

  const area =
    series.length > 1 && n > 1
      ? `M${xAt(0).toFixed(1)} ${yAt(points[0].values[1]).toFixed(1)} ${points
          .map((p, i) => `L${xAt(i).toFixed(1)} ${yAt(p.values[1]).toFixed(1)}`)
          .join(" ")} L${xAt(n - 1).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L${xAt(0).toFixed(1)} ${(
          PAD.top + plotH
        ).toFixed(1)} Z`
      : null;

  const tooltipLeft = hover === null ? 0 : Math.min(88, Math.max(12, (xAt(hover) / W) * 100));

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
            <span className="size-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.name}
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" onMouseMove={move} onMouseLeave={() => setHover(null)}>
        {area && <path d={area} fill={series[1].color} opacity={0.1} />}

        {grid.map((g) => (
          <g key={g.y}>
            <line x1={PAD.left} x2={W - PAD.right} y1={g.y} y2={g.y} stroke="#E4DACB" strokeWidth={1} />
            <text x={PAD.left - 8} y={g.y + 3} textAnchor="end" fontSize={10} fill="#78716C">
              {g.label}
            </text>
          </g>
        ))}

        {tickIndexes.map((i) => (
          <text
            key={i}
            x={xAt(i)}
            y={H - 8}
            textAnchor={n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fontSize={10}
            fill="#78716C"
          >
            {points[i].tick}
          </text>
        ))}

        {series.map((s, si) => (
          <path
            key={s.name}
            d={linePath(si)}
            fill="none"
            stroke={s.color}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {hover !== null && (
          <line
            x1={xAt(hover)}
            x2={xAt(hover)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="#A8A29E"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {series.flatMap((s, si) => {
          if (hover !== null) {
            return [
              <circle
                key={`${s.name}-hover`}
                cx={xAt(hover)}
                cy={yAt(points[hover].values[si])}
                r={3.6}
                fill={s.color}
                stroke="#FFFDF8"
                strokeWidth={1.5}
              />,
            ];
          }
          if (n > 40) return [];
          return points.map((p, i) => (
            <circle
              key={`${s.name}-${i}`}
              cx={xAt(i)}
              cy={yAt(p.values[si])}
              r={2.6}
              fill={s.color}
              stroke="#FFFDF8"
              strokeWidth={1.2}
            />
          ));
        })}
      </svg>

      {hover !== null && (
        <div
          className="pointer-events-none absolute top-7 z-10 -translate-x-1/2 rounded-md border border-line bg-white/95 px-2 py-1.5 shadow-sm"
          style={{ left: `${tooltipLeft}%` }}
        >
          <p className="mb-0.5 text-[10px] font-medium text-stone-500">{points[hover].label}</p>
          {series.map((s, si) => (
            <p key={s.name} className="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ink">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.name}
              <span className="ml-auto pl-2 font-semibold tabular-nums">{format(points[hover].values[si])}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
