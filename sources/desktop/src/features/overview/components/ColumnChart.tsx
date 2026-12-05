import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CHART_ASPECT, CHART_MARGIN, ChartLegend, ChartTooltip, GRID, Y_AXIS_WIDTH } from "./chartTheme";

export interface ColumnDatum {
  label: string;
  value: number;
  /** Dòng phụ trong tooltip (ví dụ số hóa đơn). */
  hint?: string;
}

const GOLD = "#E2B04A";
const GOLD_ACTIVE = "#A87A1F";
/** Tối đa chừng này nhãn trên trục ngang. */
const MAX_TICKS = 8;

/** Biểu đồ cột dọc, dùng cho doanh thu theo giờ / ngày / tháng. */
export default function ColumnChart({ data, format, seriesName }: { data: ColumnDatum[]; format: (n: number) => string; seriesName: string }) {
  if (data.length === 0) return null;

  return (
    <div>
      <ChartLegend items={[{ name: seriesName, color: GOLD }]} square />
      <ResponsiveContainer width="100%" aspect={CHART_ASPECT}>
        <BarChart data={data} margin={CHART_MARGIN} barCategoryGap="45%">
          <CartesianGrid {...GRID} />
          <XAxis dataKey="label" {...AXIS} interval={Math.ceil(data.length / MAX_TICKS) - 1} />
          <YAxis {...AXIS} width={Y_AXIS_WIDTH} tickFormatter={format} />
          <Tooltip
            cursor={false}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const d = active ? (payload?.[0]?.payload as ColumnDatum | undefined) : undefined;
              return d ? <ChartTooltip title={d.label} rows={[{ name: seriesName, color: GOLD, value: format(d.value) }]} hint={d.hint} square /> : null;
            }}
          />
          <Bar dataKey="value" name={seriesName} fill={GOLD} radius={[4, 4, 0, 0]} maxBarSize={42} activeBar={{ fill: GOLD_ACTIVE }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
