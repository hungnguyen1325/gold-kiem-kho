import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../auth/lib/AuthProvider";
import { useBranch } from "../branches/lib/BranchProvider";
import { fmtDate } from "../products/lib/catalog";
import { useAsyncData } from "../reports/lib/useAsyncData";
import { fetchOverview, type OverviewData } from "./actions/overview";
import KpiCards from "./components/KpiCards";
import PeriodBar from "./components/PeriodBar";
import { usePeriod } from "./lib/usePeriod";
import LatestSection from "./sections/LatestSection";
import PriceSection from "./sections/PriceSection";
import RevenueSection from "./sections/RevenueSection";
import StockSection from "./sections/StockSection";
import TopGroupsSection from "./sections/TopGroupsSection";

/**
 * "Tổng quan": số liệu do server cộng dồn sẵn (GET /overview, GET /overview/gold-prices), trang chỉ hiển thị.
 *   Kỳ xem → 4 thẻ số liệu
 *   Doanh thu (cột)        │ Nhóm hàng bán chạy
 *   Giá vàng (đường)       │ Tồn kho theo tuổi vàng (vòng, tồn hiện tại)
 *   Giao dịch gần nhất
 * Bán hàng chỉ tính hóa đơn đã thu chi trong kỳ.
 */
export default function Overview() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { selected } = useBranch();
  const branchId = selected?.id ?? null;
  const period = usePeriod();
  const [nonce, refresh] = useRefresh();

  const overview = useAsyncData<OverviewData | null>(
    null,
    () => fetchOverview({ branchId, from: period.from, to: period.to }),
    [branchId, period.from, period.to, nonce],
  );
  const data = overview.status === "ready" ? overview.data : null;
  const rangeLabel = `${period.from ? fmtDate(period.from) : t("dashboard.range.all")} – ${fmtDate(period.to)}`;

  return (
    <div aria-busy={overview.status === "loading"} className="mx-auto flex max-w-[1500px] flex-col gap-3 p-5">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{t("dashboard.welcome", { name: user?.displayName ?? "" })}</h1>
          <p className="mt-1 text-sm text-stone-500">{t("dashboard.subtitle")}</p>
        </div>
        <p className="text-xs font-medium text-stone-400 capitalize">
          {new Date().toLocaleDateString(undefined, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
        </p>
      </header>

      <PeriodBar period={period} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-medium text-ink">
          {selected?.name ?? t("dashboard.allBranches")} · {rangeLabel}
        </p>
        <button type="button" onClick={refresh} className="inline-flex items-center gap-2 rounded-md border border-line bg-paper px-3 py-2 text-xs hover:border-gold">
          <RefreshCw size={14} />
          {t("dashboard.refresh")}
        </button>
      </div>

      <KpiCards kpis={data?.kpis ?? null} rangeLabel={rangeLabel} />

      <div className="grid gap-3 xl:grid-cols-3">
        <RevenueSection className="xl:col-span-2" state={overview} data={data} rangeLabel={rangeLabel} />
        <TopGroupsSection state={overview} groups={data?.topGroups ?? []} />
        <PriceSection className="xl:col-span-2" from={period.from} to={period.to} nonce={nonce} />
        <StockSection state={overview} stock={data?.stock ?? null} />
      </div>

      <LatestSection rows={data?.latest ?? []} loading={overview.status === "loading"} rangeLabel={rangeLabel} />
    </div>
  );
}

/** Số đếm để tải lại cả trang: bấm "Làm mới" hoặc khi có giao dịch mới (sự kiện transactions-changed). */
function useRefresh(): [number, () => void] {
  const [nonce, setNonce] = useState(0);
  const refresh = () => setNonce((n) => n + 1);
  useEffect(() => {
    window.addEventListener("transactions-changed", refresh);
    return () => window.removeEventListener("transactions-changed", refresh);
  }, []);
  return [nonce, refresh];
}
