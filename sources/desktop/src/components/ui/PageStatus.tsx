import { Loader2, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

/** Màn chờ tải / lỗi tải lần đầu của một trang danh mục. */
export default function PageStatus({ status, error, onRetry }: { status: "loading" | "error"; error?: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full items-center justify-center p-6">
      {status === "loading" ? (
        <p className="flex items-center gap-2 text-sm text-stone-500">
          <Loader2 size={18} className="animate-spin text-gold-deep" />
          {t("common.loading")}
        </p>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="font-semibold text-ink">{t("common.loadError")}</p>
          {error && <p className="text-sm text-stone-500">{error}</p>}
          <button
            type="button"
            onClick={onRetry}
            className="flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3.5 text-sm font-medium text-ink hover:border-gold"
          >
            <RefreshCw size={15} />
            {t("common.retry")}
          </button>
        </div>
      )}
    </div>
  );
}
