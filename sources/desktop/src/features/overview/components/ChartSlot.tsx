import type { ReactNode } from "react";
import { CircleAlert, RefreshCw, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AsyncData } from "../../reports/lib/useAsyncData";
import EmptyChart from "./EmptyChart";

/**
 * Chỗ đặt biểu đồ trong một ChartCard: đang tải → khung chờ; lỗi → báo lỗi + Thử lại;
 * không có số liệu (`empty`) → trạng thái trống; còn lại vẽ `children`.
 */
export default function ChartSlot({
  state,
  empty,
  children,
}: {
  state: Pick<AsyncData<unknown>, "status" | "error" | "reload">;
  empty: false | { icon: LucideIcon; title: string; description?: string };
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (state.status === "loading") return <div aria-label={t("common.loading")} className="loading-skeleton h-[230px] rounded-lg" />;
  if (state.status === "error") {
    return (
      <div className="flex h-[230px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line bg-ivory/40 px-4 text-center">
        <CircleAlert size={22} className="text-gold-deep" />
        <p className="max-w-xs text-sm text-stone-500">{state.error}</p>
        <button
          type="button"
          onClick={state.reload}
          className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-xs font-medium text-ink hover:border-gold"
        >
          <RefreshCw size={13} />
          {t("common.retry")}
        </button>
      </div>
    );
  }
  if (empty) return <EmptyChart icon={empty.icon} title={empty.title} description={empty.description} />;
  return <>{children}</>;
}
