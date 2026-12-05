import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import { CircleAlert, Gem, Loader2, PackageOpen, ReceiptText, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  IconCashbook,
  IconProducts,
  IconReports,
  IconStock,
  type BrandIconProps,
} from "../../components/icons/BrandIcons";
import PageStatus from "../../components/ui/PageStatus";
import type { TranslationKeys } from "../../libs/i18n";
import { useAuth } from "../auth/lib/AuthProvider";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { productsApi } from "../products/actions/catalog";
import type { Product } from "../products/lib/types";
import { fetchPriceHistory, goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldPrice, GoldType } from "../priceList/lib/types";
import { inputBase, selectBase } from "../sales/components/ui";
import { fmtMoney, fmtNumber, fmtWeight } from "../sales/lib/format";
import ChartCard from "./components/ChartCard";
import ColumnChart from "./components/ColumnChart";
import DonutChart from "./components/DonutChart";
import EmptyChart from "./components/EmptyChart";
import LineChart, { type LineSeries } from "./components/LineChart";
import RankBars from "./components/RankBars";
import { fmtCompact, fmtDay, fmtMoment, fmtPercent } from "./lib/format";
import { EMPTY_SALES } from "./lib/types";

const DAY = 86_400_000;

/** Kỳ xem của trang: các mốc nhanh và khoảng tự chọn. */
type PeriodKey = "today" | "7" | "30" | "90" | "all" | "custom";
const PERIODS: PeriodKey[] = ["today", "7", "30", "90", "all", "custom"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, days: number) => {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
};
const parseIso = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
};

interface Period {
  /** null = lấy từ đầu dữ liệu. */
  start: Date | null;
  end: Date;
  startIso: string | null;
  endIso: string;
}

/** Bảng màu cho các lát của biểu đồ tồn kho. */
const SLICE_COLORS = ["#13294B", "#E2B04A", "#A87A1F", "#7C8B9E", "#C9A227", "#5B6B7F"];

type HistoryState = { status: "loading" | "ready" | "error"; rows: GoldPrice[]; error: string };

/** Tiền vốn của một món: ưu tiên "tiền vốn" server tính, không có thì cộng các khoản chi phí. */
const itemCost = (p: Product) =>
  p.capitalCost > 0 ? p.capitalCost : p.purchasePrice + p.costLaborFee + p.costStoneFee;

/**
 * "Tổng quan": tồn kho, biến động giá vàng và hoạt động bán hàng theo kỳ.
 *   ┌ Kỳ xem: hôm nay / 7 / 30 / 90 ngày / tất cả / từ ngày – đến ngày ┐
 *   ┌ 4 thẻ số liệu ┐
 *   ┌ Biến động giá vàng (đường) ─────────┐ ┌ Tồn kho theo tuổi vàng (vòng) ┐
 *   ┌ Doanh thu theo ngày (cột) ──────────┐ ┌ Sản phẩm bán chạy ────────────┐
 * Số liệu tồn kho lấy từ hàng IN_STOCK của chi nhánh đang chọn (luôn là hiện tại);
 * lịch sử giá, doanh thu và hàng bán chạy lọc theo kỳ đang xem. Doanh thu / hàng
 * bán chạy chờ module bán hàng nên hiện trạng thái trống.
 */
export default function Overview() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { selected } = useBranch();
  const branchId = selected?.id ?? null;

  const [types, setTypes] = useState<GoldType[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [activeTypeId, setActiveTypeId] = useState("");
  const [periodKey, setPeriodKey] = useState<PeriodKey>("30");
  const [customFrom, setCustomFrom] = useState(() => isoDate(addDays(startOfDay(new Date()), -29)));
  const [customTo, setCustomTo] = useState(() => isoDate(new Date()));
  const [history, setHistory] = useState<HistoryState>({ status: "loading", rows: [], error: "" });
  const [historyNonce, setHistoryNonce] = useState(0);

  const load = useCallback(async () => {
    try {
      const [goldTypes, stock] = await Promise.all([
        goldTypesApi.list(),
        productsApi.list({ branchId, status: "IN_STOCK" }),
      ]);
      setTypes(goldTypes);
      setProducts(stock);
      setActiveTypeId((current) =>
        current && goldTypes.some((g) => g.id === current)
          ? current
          : (goldTypes.find((g) => g.price)?.id ?? goldTypes[0]?.id ?? ""),
      );
      setLoadError("");
      setStatus("ready");
    } catch (err) {
      setLoadError(errorText(err, t));
      setStatus("error");
    }
  }, [branchId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!activeTypeId) {
      setHistory({ status: "ready", rows: [], error: "" });
      return;
    }
    let alive = true;
    setHistory({ status: "loading", rows: [], error: "" });
    fetchPriceHistory(activeTypeId).then(
      (rows) => {
        if (alive) setHistory({ status: "ready", rows, error: "" });
      },
      (err) => {
        if (alive) setHistory({ status: "error", rows: [], error: errorText(err, t) });
      },
    );
    return () => {
      alive = false;
    };
  }, [activeTypeId, historyNonce, t]);

  /** Kỳ đang xem; "Tất cả" không giới hạn mốc bắt đầu. */
  const period = useMemo<Period>(() => {
    const end = startOfDay(new Date());
    if (periodKey === "all") {
      return { start: null, end, startIso: null, endIso: isoDate(end) };
    }
    if (periodKey === "custom") {
      const a = customFrom ? parseIso(customFrom) : end;
      const b = customTo ? parseIso(customTo) : end;
      const start = startOfDay(a <= b ? a : b);
      const finish = startOfDay(a <= b ? b : a);
      return {
        start,
        end: finish,
        startIso: isoDate(start),
        endIso: isoDate(finish),
      };
    }
    const days = periodKey === "today" ? 1 : Number(periodKey);
    const start = addDays(end, -(days - 1));
    return { start, end, startIso: isoDate(start), endIso: isoDate(end) };
  }, [periodKey, customFrom, customTo]);

  const choosePeriod = (key: PeriodKey) => {
    setPeriodKey(key);
    if (key === "all" || key === "custom") return;
    const end = startOfDay(new Date());
    const days = key === "today" ? 1 : Number(key);
    setCustomFrom(isoDate(addDays(end, -(days - 1))));
    setCustomTo(isoDate(end));
  };

  /** Lịch sử giá trong kỳ đang chọn, thêm mốc giá gần nhất trước kỳ để đường không bị cắt. */
  const pricePoints = useMemo(() => {
    const all = history.rows
      .filter((p) => Math.max(p.retailBuyPrice, p.retailSellPrice) > 0)
      .slice()
      .sort((a, b) => Date.parse(a.effectiveAt) - Date.parse(b.effectiveAt));
    if (all.length === 0) return [];

    const from = period.start ? period.start.getTime() : Number.NEGATIVE_INFINITY;
    const to = period.end.getTime() + DAY - 1;
    const before = period.start ? all.filter((p) => Date.parse(p.effectiveAt) < from) : [];
    const rows = [
      ...(before.length > 0 ? [before[before.length - 1]] : []),
      ...all.filter((p) => {
        const at = Date.parse(p.effectiveAt);
        return at >= from && at <= to;
      }),
    ];
    return rows.map((p) => ({
      label: fmtMoment(p.effectiveAt),
      tick: fmtDay(p.effectiveAt),
      values: [p.retailBuyPrice, p.retailSellPrice],
    }));
  }, [history.rows, period]);

  /** Mức tăng/giảm của giá bán ra so với mốc đầu tiên trong khoảng đang xem. */
  const priceChange = useMemo(() => {
    if (pricePoints.length < 2) return null;
    const first = pricePoints[0].values[1];
    const last = pricePoints[pricePoints.length - 1].values[1];
    return first > 0 ? ((last - first) / first) * 100 : null;
  }, [pricePoints]);

  const stockSlices = useMemo(() => {
    const known = new Set(types.map((g) => g.id));
    const byType = new Map<string, number>();
    let other = 0;
    for (const p of products) {
      if (known.has(p.goldTypeId)) byType.set(p.goldTypeId, (byType.get(p.goldTypeId) ?? 0) + p.goldWeight);
      else other += p.goldWeight;
    }
    const slices = types
      .map((g) => ({ id: g.id, label: g.code, value: byType.get(g.id) ?? 0 }))
      .filter((s) => s.value > 0);
    if (other > 0) slices.push({ id: "other", label: t("dashboard.chart.stock.other"), value: other });
    return slices
      .sort((a, b) => b.value - a.value)
      .map((s, i) => ({ ...s, color: SLICE_COLORS[i % SLICE_COLORS.length] }));
  }, [products, types, t]);

  const totalWeight = useMemo(() => products.reduce((sum, p) => sum + p.goldWeight, 0), [products]);
  const totalCost = useMemo(() => products.reduce((sum, p) => sum + itemCost(p), 0), [products]);
  const stockTotal = stockSlices.reduce((sum, s) => sum + s.value, 0);

  const now = new Date();
  const revenueRows = useMemo(() => {
    const rows = EMPTY_SALES.revenue.slice().sort((a, b) => a.date.localeCompare(b.date));
    return rows.filter((d) => (!period.startIso || d.date >= period.startIso) && d.date <= period.endIso);
  }, [period]);

  /** Doanh thu từng ngày trong kỳ; kỳ dài hơn 120 ngày chỉ vẽ các ngày có phát sinh. */
  const revenueData = useMemo(() => {
    if (revenueRows.length === 0) return [];
    const from = period.startIso ?? revenueRows[0].date;
    const to = period.startIso ? period.endIso : revenueRows[revenueRows.length - 1].date;
    const days = Math.round((parseIso(to).getTime() - parseIso(from).getTime()) / DAY) + 1;
    const byDate = new Map(revenueRows.map((d) => [d.date, d]));
    if (days > 120) {
      return revenueRows.map((d) => ({
        label: fmtDay(d.date),
        value: d.revenue,
        hint: t("dashboard.chart.revenue.invoices", { count: d.invoices }),
      }));
    }
    return Array.from({ length: days }, (_, i) => {
      const date = isoDate(addDays(parseIso(from), i));
      const row = byDate.get(date);
      return {
        label: fmtDay(date),
        value: row?.revenue ?? 0,
        hint: t("dashboard.chart.revenue.invoices", { count: row?.invoices ?? 0 }),
      };
    });
  }, [revenueRows, period, t]);

  const revenueTotal = revenueRows.reduce((sum, d) => sum + d.revenue, 0);
  const invoiceTotal = revenueRows.reduce((sum, d) => sum + d.invoices, 0);
  const topItems = EMPTY_SALES.topProducts.slice(0, 5).map((p) => ({
    id: p.id,
    label: p.name,
    value: p.qty,
    hint: t("dashboard.chart.top.revenue", { value: `${fmtMoney(p.revenue)} đ` }),
  }));

  if (status !== "ready") {
    return <PageStatus status={status} error={loadError} onRetry={() => void load()} />;
  }

  const priceSeries: LineSeries[] = [
    { name: t("dashboard.chart.price.buy"), color: "#13294B" },
    { name: t("dashboard.chart.price.sell"), color: "#A87A1F" },
  ];

  const stats: { key: TranslationKeys; icon: ComponentType<BrandIconProps>; value: string; hint: string }[] = [
    {
      key: "dashboard.stat.stock",
      icon: IconStock,
      value: totalWeight > 0 ? `${fmtWeight(totalWeight)} ${t("dashboard.unit.chi")}` : "—",
      hint: t("dashboard.stat.stockHint", { count: products.length }),
    },
    {
      key: "dashboard.stat.capital",
      icon: IconCashbook,
      value: totalCost > 0 ? `${fmtMoney(totalCost)} đ` : "—",
      hint: t("dashboard.stat.capitalHint"),
    },
    {
      key: "dashboard.stat.items",
      icon: IconProducts,
      value: products.length > 0 ? fmtNumber(products.length) : "—",
      hint: t("dashboard.stat.itemsHint"),
    },
    {
      key: "dashboard.stat.revenue",
      icon: IconReports,
      value: revenueRows.length > 0 ? `${fmtMoney(revenueTotal)} đ` : "—",
      hint:
        revenueRows.length > 0
          ? t("dashboard.chart.revenue.invoices", { count: invoiceTotal })
          : t("dashboard.stat.revenueHint"),
    },
  ];

  return (
    <div className="mx-auto max-w-[1500px] p-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t("dashboard.welcome", { name: user?.displayName ?? "" })}</h1>
          <p className="mt-1 text-sm text-stone-500">{t("dashboard.subtitle")}</p>
        </div>
        <p className="text-xs font-medium text-stone-400 capitalize">
          {now.toLocaleDateString(undefined, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
        </p>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2">
        <span className="text-xs font-medium text-stone-500">{t("dashboard.period.label")}</span>
        <div className="flex h-8 items-center gap-0.5 rounded-md border border-line bg-white p-0.5">
          {PERIODS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => choosePeriod(key)}
              className={`h-7 rounded px-2 text-xs font-medium transition-colors ${
                periodKey === key ? "bg-ink text-white" : "text-stone-500 hover:text-ink"
              }`}
            >
              {key === "today"
                ? t("dashboard.period.today")
                : key === "all"
                  ? t("dashboard.range.all")
                  : key === "custom"
                    ? t("dashboard.period.custom")
                    : t("dashboard.range.days", { count: Number(key) })}
            </button>
          ))}
        </div>
        {periodKey === "custom" && (
          <>
            <label className="flex items-center gap-1.5 text-xs text-stone-500">
              {t("dashboard.period.from")}
              <input
                type="date"
                value={customFrom}
                max={customTo || undefined}
                onChange={(e) => {
                  setCustomFrom(e.target.value);
                  setPeriodKey("custom");
                }}
                className={`${inputBase} h-8! w-36 tabular-nums`}
              />
            </label>
            <span className="text-stone-400">–</span>
            <label className="flex items-center gap-1.5 text-xs text-stone-500">
              {t("dashboard.period.to")}
              <input
                type="date"
                value={customTo}
                min={customFrom || undefined}
                onChange={(e) => {
                  setCustomTo(e.target.value);
                  setPeriodKey("custom");
                }}
                className={`${inputBase} h-8! w-36 tabular-nums`}
              />
            </label>
          </>
        )}
        <span className="ml-auto text-[11px] text-stone-400">{t("dashboard.period.currentNote")}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(({ key, icon: Icon, value, hint }) => (
          <div key={key} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ivory/70 ring-1 ring-line/60">
              <Icon size={30} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-stone-500">{t(key)}</p>
              <p className="mt-0.5 truncate text-xl font-semibold text-ink">{value}</p>
              <p className="mt-0.5 truncate text-[11px] text-stone-400">{hint}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title={t("dashboard.chart.price.title")}
          description={t("dashboard.chart.price.desc")}
          actions={
            types.length > 0 ? (
              <>
                {priceChange !== null && (
                  <span
                    title={t("dashboard.chart.price.growth")}
                    aria-label={t("dashboard.chart.price.growth")}
                    className={`inline-flex h-9 items-center gap-1 rounded-md px-2.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${
                      priceChange >= 0
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                        : "bg-rose-50 text-rose-700 ring-rose-200"
                    }`}
                  >
                    {priceChange >= 0 ? <TrendingUp size={13} strokeWidth={2.4} /> : <TrendingDown size={13} strokeWidth={2.4} />}
                    {`${priceChange >= 0 ? "+" : ""}${fmtPercent(priceChange)}`}
                  </span>
                )}
                <div className="w-44">
                  <select
                    value={activeTypeId}
                    onChange={(e) => setActiveTypeId(e.target.value)}
                    aria-label={t("dashboard.chart.price.type")}
                    className={selectBase}
                  >
                    {types.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} · {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : undefined
          }
        >
          {types.length === 0 ? (
            <EmptyChart icon={TrendingUp} title={t("dashboard.chart.price.noTypes")} description={t("dashboard.chart.price.noTypesDesc")} />
          ) : history.status === "loading" ? (
            <div className="flex h-[230px] items-center justify-center rounded-lg bg-ivory/40 text-sm text-stone-500">
              <Loader2 size={16} className="mr-2 animate-spin text-gold-deep" />
              {t("common.loading")}
            </div>
          ) : history.status === "error" ? (
            <div className="flex h-[230px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-ivory/40 px-4 text-center">
              <CircleAlert size={22} className="text-gold-deep" />
              <p className="max-w-xs text-sm text-stone-500">{history.error}</p>
              <button
                type="button"
                onClick={() => setHistoryNonce((n) => n + 1)}
                className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-ink hover:border-gold"
              >
                <RefreshCw size={13} />
                {t("common.retry")}
              </button>
            </div>
          ) : pricePoints.length === 0 ? (
            <EmptyChart icon={TrendingUp} title={t("dashboard.chart.price.empty")} description={t("dashboard.chart.price.emptyDesc")} />
          ) : (
            <LineChart points={pricePoints} series={priceSeries} format={fmtCompact} />
          )}
        </ChartCard>

        <ChartCard title={t("dashboard.chart.stock.title")} description={t("dashboard.chart.stock.desc")}>
          {stockSlices.length === 0 ? (
            <EmptyChart icon={PackageOpen} title={t("dashboard.chart.stock.empty")} description={t("dashboard.chart.stock.emptyDesc")} />
          ) : (
            <DonutChart slices={stockSlices} total={stockTotal} centerLabel={t("dashboard.unit.chi")} format={fmtWeight} />
          )}
        </ChartCard>

        <ChartCard
          className="xl:col-span-2"
          title={t("dashboard.chart.revenue.title")}
          description={t("dashboard.chart.revenue.desc")}
          actions={
            revenueData.length > 0 ? (
              <span className="text-xs font-medium text-stone-500">
                {t("dashboard.chart.revenue.total", { value: `${fmtMoney(revenueTotal)} đ` })}
              </span>
            ) : undefined
          }
        >
          {revenueData.length === 0 ? (
            <EmptyChart icon={ReceiptText} title={t("dashboard.chart.revenue.empty")} description={t("dashboard.chart.revenue.emptyDesc")} />
          ) : (
            <ColumnChart data={revenueData} format={fmtCompact} seriesName={t("dashboard.chart.revenue.series")} />
          )}
        </ChartCard>

        <ChartCard title={t("dashboard.chart.top.title")} description={t("dashboard.chart.top.desc")}>
          {topItems.length === 0 ? (
            <EmptyChart icon={Gem} title={t("dashboard.chart.top.empty")} description={t("dashboard.chart.top.emptyDesc")} />
          ) : (
            <RankBars items={topItems} format={(n) => `${fmtNumber(n)} ${t("dashboard.unit.items")}`} />
          )}
        </ChartCard>
      </div>
    </div>
  );
}
