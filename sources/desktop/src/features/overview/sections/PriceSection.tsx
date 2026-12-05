import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { goldTypesApi } from "../../priceList/actions/goldTypes";
import type { GoldType } from "../../priceList/lib/types";
import { useAsyncData } from "../../reports/lib/useAsyncData";
import { selectBase } from "../../sales/components/ui";
import { fetchGoldPriceSeries, type GoldPriceSeries } from "../actions/overview";
import ChartCard from "../components/ChartCard";
import ChartSlot from "../components/ChartSlot";
import LineChart from "../components/LineChart";
import { fmtCompact, fmtDay, fmtMoment, fmtPercent } from "../lib/format";

/** Biến động giá mua vào / bán ra của một tuổi vàng trong kỳ, kèm % tăng giảm so với đầu kỳ. */
export default function PriceSection({ from, to, nonce, className }: { from: string | null; to: string; nonce: number; className?: string }) {
  const { t } = useTranslation();
  const types = useAsyncData<GoldType[]>([], () => goldTypesApi.list(), [nonce]);
  const [picked, setPicked] = useState("");
  // Mặc định: tuổi vàng đầu tiên đã có giá.
  const typeId = types.data.some((g) => g.id === picked) ? picked : (types.data.find((g) => g.price)?.id ?? types.data[0]?.id ?? "");
  const prices = useAsyncData<GoldPriceSeries | null>(
    null,
    () => (typeId ? fetchGoldPriceSeries(typeId, from, to) : Promise.resolve(null)),
    [typeId, from, to, nonce],
  );

  const points = (prices.data?.points ?? []).map((p) => ({ label: fmtMoment(p.at), tick: fmtDay(p.at), values: [p.buy, p.sell] }));
  const change = prices.data?.changePercent ?? null;
  const series = [
    { name: t("dashboard.chart.price.buy"), color: "#13294B" },
    { name: t("dashboard.chart.price.sell"), color: "#A87A1F" },
  ];

  const actions =
    types.data.length > 0 ? (
      <>
        {change !== null && <ChangeBadge change={change} label={t("dashboard.chart.price.growth")} />}
        <select value={typeId} onChange={(e) => setPicked(e.target.value)} aria-label={t("dashboard.chart.price.type")} className={`${selectBase} w-44!`}>
          {types.data.map((g) => (
            <option key={g.id} value={g.id}>
              {g.code} · {g.name}
            </option>
          ))}
        </select>
      </>
    ) : undefined;

  return (
    <ChartCard className={className} title={t("dashboard.chart.price.title")} description={t("dashboard.chart.price.desc")} actions={actions}>
      <ChartSlot
        state={types.status !== "ready" ? types : prices}
        empty={
          types.data.length === 0
            ? { icon: TrendingUp, title: t("dashboard.chart.price.noTypes"), description: t("dashboard.chart.price.noTypesDesc") }
            : points.length === 0 && { icon: TrendingUp, title: t("dashboard.chart.price.empty"), description: t("dashboard.chart.price.emptyDesc") }
        }
      >
        <LineChart points={points} series={series} format={fmtCompact} />
      </ChartSlot>
    </ChartCard>
  );
}

function ChangeBadge({ change, label }: { change: number; label: string }) {
  const up = change >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      title={label}
      aria-label={label}
      className={`inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${
        up ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-rose-50 text-rose-700 ring-rose-200"
      }`}
    >
      <Icon size={13} strokeWidth={2.4} />
      {`${up ? "+" : ""}${fmtPercent(change)}`}
    </span>
  );
}
