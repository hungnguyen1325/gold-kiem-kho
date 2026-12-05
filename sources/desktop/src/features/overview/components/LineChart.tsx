import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CHART_ASPECT, CHART_MARGIN, ChartLegend, ChartTooltip, DOT_STROKE, GRID, Y_AXIS_WIDTH } from "./chartTheme";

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

/** Quá chừng này điểm thì bỏ chấm, chỉ còn đường. */
const MAX_DOTS = 40;

/** Biểu đồ đường nhiều series, dùng cho biến động giá mua vào / bán ra (series thứ hai có nền mờ bên dưới). */
export default function LineChart({ points, series, format }: { points: LinePoint[]; series: LineSeries[]; format: (n: number) => string }) {
  if (points.length === 0) return null;
  const data = points.map((p) => ({ label: p.label, tick: p.tick, ...Object.fromEntries(p.values.map((v, i) => [`s${i}`, v])) }));
  const dots = points.length <= MAX_DOTS;

  return (
    <div>
      <ChartLegend items={series} />
      <ResponsiveContainer width="100%" aspect={CHART_ASPECT}>
        <ComposedChart data={data} margin={CHART_MARGIN}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="tick" {...AXIS} interval="preserveStartEnd" minTickGap={28} />
          <YAxis {...AXIS} width={Y_AXIS_WIDTH} domain={["auto", "auto"]} tickFormatter={format} />
          <Tooltip
            cursor={{ stroke: "#A8A29E", strokeDasharray: "3 3" }}
            isAnimationActive={false}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <ChartTooltip
                  title={payload[0].payload.label}
                  rows={series.map((s, i) => ({ name: s.name, color: s.color, value: format(Number(payload[0].payload[`s${i}`])) }))}
                />
              ) : null
            }
          />
          {series.length > 1 && <Area dataKey="s1" fill={series[1].color} fillOpacity={0.1} stroke="none" activeDot={false} tooltipType="none" />}
          {series.map((s, i) => (
            <Line
              key={s.name}
              dataKey={`s${i}`}
              name={s.name}
              stroke={s.color}
              strokeWidth={2.4}
              strokeLinecap="round"
              dot={dots ? { r: 2.6, fill: s.color, stroke: DOT_STROKE, strokeWidth: 1.2 } : false}
              activeDot={{ r: 3.6, fill: s.color, stroke: DOT_STROKE, strokeWidth: 1.5 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
