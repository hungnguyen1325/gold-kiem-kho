import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, CHART_MARGIN, ChartLegend, ChartTooltip, DOT_STROKE, GRID, Y_AXIS_WIDTH } from "../../overview/components/chartTheme";
import { fmtCompact } from "../../overview/lib/format";
import type { AssistantChart } from "../lib/useConversations";

/** Màu các dãy số / phần bánh: vàng, xanh đậm, xanh ngọc, đỏ gạch, tím, xám. */
const COLORS = ["#E2B04A", "#13294B", "#3F8F7B", "#B5543A", "#7E6FB0", "#78716C", "#A87A1F", "#4F7CAC"];
const MAX_TICKS = 10;

const full = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });

/** Giá trị đầy đủ kèm đơn vị: "12.500.000 đ", "2,375 chỉ". */
const fmtFull = (n: number, unit: string) => (unit ? `${full.format(n)} ${unit}` : full.format(n));
/** Trục số: tiền thì rút gọn (15,2 tr), đơn vị khác giữ số. */
const fmtAxis = (n: number, unit: string) => (unit === "đ" || unit.toLowerCase().includes("đồng") || Math.abs(n) >= 100_000 ? fmtCompact(n) : full.format(n));

/** Một biểu đồ trợ lý gửi kèm câu trả lời: cột, đường hoặc bánh. */
export default function ChartCard({ chart }: { chart: AssistantChart }) {
  const series = chart.series.filter((s) => s.values.length === chart.labels.length);
  if (!chart.labels.length || !series.length) return null;
  const data = chart.labels.map((label, i) => ({ label, ...Object.fromEntries(series.map((s, k) => [`s${k}`, s.values[i]])) }));
  const legend = series.map((s, k) => ({ name: s.name, color: COLORS[k % COLORS.length] }));
  const interval = Math.max(0, Math.ceil(data.length / MAX_TICKS) - 1);

  const tooltip = (
    <Tooltip
      cursor={false}
      isAnimationActive={false}
      content={({ active, payload, label }) =>
        active && payload?.length ? (
          <ChartTooltip
            title={String(label ?? payload[0]?.payload?.label ?? "")}
            rows={payload.map((p, k) => ({ name: String(p.name ?? ""), color: String(p.color ?? COLORS[k]), value: fmtFull(Number(p.value), chart.unit) }))}
          />
        ) : null
      }
    />
  );

  return (
    <figure className="rounded-xl border border-line bg-paper px-4 pt-3 pb-2">
      {chart.title && <figcaption className="mb-2 text-sm font-semibold text-ink">{chart.title}</figcaption>}
      {chart.type === "pie" ? (
        <PieBody labels={chart.labels} values={series[0].values} unit={chart.unit} />
      ) : (
        <>
          {series.length > 1 && <ChartLegend items={legend} square={chart.type === "bar"} />}
          <ResponsiveContainer width="100%" height={240}>
            {chart.type === "line" ? (
              <LineChart data={data} margin={CHART_MARGIN}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} interval={interval} />
                <YAxis {...AXIS} width={Y_AXIS_WIDTH} tickFormatter={(n: number) => fmtAxis(n, chart.unit)} domain={["auto", "auto"]} />
                {tooltip}
                {series.map((s, k) => (
                  <Line
                    key={k}
                    type="monotone"
                    dataKey={`s${k}`}
                    name={s.name}
                    stroke={COLORS[k % COLORS.length]}
                    strokeWidth={2}
                    dot={data.length <= 31 ? { r: 3, fill: COLORS[k % COLORS.length], stroke: DOT_STROKE, strokeWidth: 1.5 } : false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            ) : (
              <BarChart data={data} margin={CHART_MARGIN} barCategoryGap={series.length > 1 ? "25%" : "40%"}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="label" {...AXIS} interval={interval} />
                <YAxis {...AXIS} width={Y_AXIS_WIDTH} tickFormatter={(n: number) => fmtAxis(n, chart.unit)} />
                {tooltip}
                {series.map((s, k) => (
                  <Bar key={k} dataKey={`s${k}`} name={s.name} fill={COLORS[k % COLORS.length]} radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </>
      )}
    </figure>
  );
}

/** Biểu đồ bánh + bảng chú giải có giá trị và tỉ lệ %. */
function PieBody({ labels, values, unit }: { labels: string[]; values: number[]; unit: string }) {
  const total = values.reduce((a, b) => a + Math.max(0, b), 0);
  const data = labels.map((label, i) => ({ label, value: Math.max(0, values[i]) }));
  return (
    <div className="flex items-center gap-4">
      <div className="size-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" innerRadius="55%" outerRadius="95%" paddingAngle={1} stroke={DOT_STROKE} isAnimationActive={false}>
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-1 text-[13px]">
        {data.map((d, i) => (
          <li key={i} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate text-stone-600" title={d.label}>
              {d.label}
            </span>
            <span className="font-medium whitespace-nowrap text-ink tabular-nums">{fmtFull(d.value, unit)}</span>
            <span className="w-12 text-right text-stone-400 tabular-nums">{total ? `${full.format(Math.round((d.value / total) * 1000) / 10)}%` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
