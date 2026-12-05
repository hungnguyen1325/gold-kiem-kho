import { useTranslation } from "react-i18next";

/**
 * Tiêu đề phần chi tiết của trang danh mục (vd. "Danh sách hàng hóa"). Dòng phụ chỉ hiện khi có `subtitle`
 * (vd. giờ cập nhật giá) hoặc đang tích chọn dòng ("Đã chọn N · Bỏ chọn"); không hiện số lượng kết quả.
 * Tiêu đề cố định: nhóm đang lọc đã tô sáng ở cây bên trái, không lặp lại ở đây.
 */
export default function ListTitle({ title, subtitle, picked = 0, onUnpick }: { title: string; subtitle?: string; picked?: number; onUnpick?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-[340px] min-w-0 shrink">
      <h1 className="truncate text-[15px] font-semibold text-ink" title={title}>
        {title}
      </h1>
      {(subtitle || picked > 0) && (
      <p className="flex items-center gap-1.5 text-xs whitespace-nowrap text-stone-500">
        {subtitle}
        {picked > 0 && (
          <>
            {subtitle && <span className="text-stone-300">·</span>}
            <span className="font-semibold text-ink">{t("common.picked", { count: picked })}</span>
            <button type="button" onClick={onUnpick} className="underline underline-offset-2 hover:text-ink">
              {t("common.unpick")}
            </button>
          </>
        )}
      </p>
      )}
    </div>
  );
}
