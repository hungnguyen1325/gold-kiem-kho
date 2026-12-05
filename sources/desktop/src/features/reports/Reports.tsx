import { useMemo, useState } from "react";
import { Building2, ChevronRight, RefreshCw, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconReports } from "../../components/icons/BrandIcons";
import SearchBox from "../../components/ui/SearchBox";
import { useBranch } from "../branches/lib/BranchProvider";
import { fold } from "../products/lib/catalog";
import { card, inputBase } from "../sales/components/ui";
import AgingReport from "./views/AgingReport";
import CashflowReport from "./views/CashflowReport";
import CustomersReport from "./views/CustomersReport";
import InventoryReport from "./views/InventoryReport";
import InvoicesReport from "./views/InvoicesReport";
import PriceReport from "./views/PriceReport";
import ProductProfitReport from "./views/ProductProfitReport";
import PurchasesReport from "./views/PurchasesReport";
import RevenueReport from "./views/RevenueReport";
import SalesLedgerReport from "./views/SalesLedgerReport";
import SalesSummaryReport from "./views/SalesSummaryReport";
import StaffReport from "./views/StaffReport";
import SuppliersReport from "./views/SuppliersReport";
import { getReport, REPORT_GROUPS, REPORTS, type ReportDef, type ReportId } from "./lib/catalog";
import {
  addDays,
  defaultCustomFrom,
  defaultCustomTo,
  isoDate,
  makePeriod,
  PERIOD_KEYS,
  startOfDay,
  type PeriodKey,
} from "./lib/period";

/**
 * Báo cáo: cột trái là toàn bộ loại báo cáo (theo nhóm), cột phải là báo cáo đang chọn.
 *   ┌ Danh mục báo cáo ───┐ ┌ Doanh thu bán hàng · kỳ xem · tải lại ──────────────────────────┐
 *   │ tìm · Bán hàng      │ │ 4 thẻ số liệu · biểu đồ · bảng chi tiết (lọc / sắp xếp / kéo cột) │
 *   │ Nhập hàng · Tồn kho │ │                                                                  │
 *   └ Tài chính ──────────┘ └──────────────────────────────────────────────────────────────────┘
 */
export default function Reports() {
  const { t } = useTranslation();
  const { selected } = useBranch();
  const branchId = selected?.id ?? null;
  const [activeId, setActiveId] = useState<ReportId>("revenue");
  const [query, setQuery] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [periodKey, setPeriodKey] = useState<PeriodKey>("today");
  const [customFrom, setCustomFrom] = useState(defaultCustomFrom);
  const [customTo, setCustomTo] = useState(defaultCustomTo);

  const period = useMemo(() => makePeriod(periodKey, customFrom, customTo), [periodKey, customFrom, customTo]);
  const report = getReport(activeId);
  const ReportIcon = report.icon;
  const groupLabel = REPORT_GROUPS.find((g) => g.id === report.group)?.label ?? "reports.group.sales";

  const groups = useMemo(() => {
    const q = fold(query.trim());
    return REPORT_GROUPS.map((group) => ({
      ...group,
      items: REPORTS.filter((r) => r.group === group.id && (!q || fold(`${t(r.label)} ${t(r.desc)}`).includes(q))),
    })).filter((g) => g.items.length > 0);
  }, [query, t]);

  const choosePeriod = (key: PeriodKey) => {
    setPeriodKey(key);
    if (key === "all" || key === "custom") return;
    const end = startOfDay(new Date());
    const days = key === "today" ? 1 : Number(key);
    setCustomFrom(isoDate(addDays(end, -(days - 1))));
    setCustomTo(isoDate(end));
  };

  return (
    <div className="flex h-full min-h-[640px] min-w-[1100px] gap-2.5 p-2.5">
      {/* 1 · danh mục báo cáo */}
      <aside className={`${card} flex w-[300px] shrink-0 flex-col overflow-hidden`}>
        <div className="shrink-0 border-b border-line px-3 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink text-gold shadow-sm">
              <IconReports size={30} />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg leading-tight font-semibold text-ink">{t("reports.title")}</h1>
              <p className="truncate text-[11px] text-stone-500">{t("reports.subtitle")}</p>
            </div>
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder={t("reports.searchNav")} className="mt-3 max-w-none" />
        </div>

        <nav className="min-h-0 flex-1 overflow-auto px-2 py-2.5">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center text-stone-400">
              <SearchX size={24} />
              <p className="text-xs">{t("reports.noMatchNav")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="px-2 pb-1 text-[10px] font-semibold tracking-[0.14em] text-stone-400 uppercase">
                    {t(group.label)}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => (
                      <ReportNavItem
                        key={item.id}
                        item={item}
                        active={item.id === activeId}
                        onSelect={() => setActiveId(item.id)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-2 border-t border-line bg-ivory/50 px-3 py-2">
          <Building2 size={13} className="shrink-0 text-stone-400" />
          <span className="truncate text-[11px] text-stone-500">
            {selected ? selected.name : t("stock.allBranches")}
          </span>
          <span className="ml-auto shrink-0 text-[10px] font-medium text-stone-400">
            {t("reports.count", { count: REPORTS.length })}
          </span>
        </div>
      </aside>

      {/* 2 · báo cáo đang chọn */}
      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`}>
        <header className="shrink-0 border-b border-line bg-gradient-to-r from-paper to-ivory/35 px-4 py-3">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold-deep ring-1 ring-gold/25">
              <ReportIcon size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl leading-tight font-semibold text-ink">{t(report.label)}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold tracking-wide text-stone-500 uppercase ring-1 ring-line">
                  {t(groupLabel)}
                </span>
                {report.live && (
                  <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-semibold text-gold-deep ring-1 ring-gold/30">
                    {t("reports.current")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-stone-500">{t(report.desc)}</p>
            </div>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              title={t("stock.refresh")}
              aria-label={t("stock.refresh")}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors outline-none hover:border-gold hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/40"
            >
              <RefreshCw size={13} />
              {t("stock.refresh")}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {report.live ? (
              <p className="text-[11px] text-stone-400">
                {t("reports.liveNote", { branch: selected?.name ?? t("stock.allBranches") })}
              </p>
            ) : (
              <>
                <span className="text-[11px] font-medium text-stone-500">{t("dashboard.period.label")}</span>
                <div className="flex h-8 items-center gap-0.5 rounded-md border border-line bg-white p-0.5">
                  {PERIOD_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => choosePeriod(key)}
                      aria-pressed={periodKey === key}
                      className={`h-7 rounded px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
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
                    <label className="flex items-center gap-1.5 text-[11px] text-stone-500">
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
                    <label className="flex items-center gap-1.5 text-[11px] text-stone-500">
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
                <span className="ml-auto text-[11px] text-stone-400">
                  {t("reports.scopeBranch", { branch: selected?.name ?? t("stock.allBranches") })}
                </span>
              </>
            )}
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-ivory/25 p-3">
          <ReportBody id={activeId} branchId={branchId} period={period} refreshKey={refreshKey} />
        </div>
      </section>
    </div>
  );
}

function ReportNavItem({ item, active, onSelect }: { item: ReportDef; active: boolean; onSelect: () => void }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "page" : undefined}
      className={`group relative flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/40 ${
        active ? "bg-gold/12 text-ink" : "text-stone-600 hover:bg-ivory/80"
      }`}
    >
      {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-gold" />}
      <span
        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-md transition-colors ${
          active ? "bg-ink text-gold" : "bg-ivory text-stone-500 group-hover:text-ink"
        }`}
      >
        <Icon size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{t(item.label)}</span>
        <span className="mt-0.5 block truncate text-[11px] leading-tight text-stone-400">{t(item.desc)}</span>
      </span>
      {active && <ChevronRight size={14} className="mt-1.5 shrink-0 text-gold-deep" />}
    </button>
  );
}

/** Chọn component báo cáo theo id đang chọn. */
function ReportBody({
  id,
  branchId,
  period,
  refreshKey,
}: {
  id: ReportId;
  branchId: string | null;
  period: ReturnType<typeof makePeriod>;
  refreshKey: number;
}) {
  switch (id) {
    case "salesLedger":
      return <SalesLedgerReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "salesSummary":
      return <SalesSummaryReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "productProfit":
      return <ProductProfitReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "revenue":
      return <RevenueReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "invoices":
      return <InvoicesReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "staff":
      return <StaffReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "customers":
      return <CustomersReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "purchases":
      return <PurchasesReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "suppliers":
      return <SuppliersReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "inventory":
      return <InventoryReport branchId={branchId} refreshKey={refreshKey} />;
    case "aging":
      return <AgingReport branchId={branchId} refreshKey={refreshKey} />;
    case "cashflow":
      return <CashflowReport branchId={branchId} period={period} refreshKey={refreshKey} />;
    case "price":
      return <PriceReport branchId={branchId} period={period} refreshKey={refreshKey} />;
  }
}
