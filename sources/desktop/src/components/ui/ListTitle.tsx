import { useTranslation } from "react-i18next";

/** Tiêu đề dạng đường dẫn ("CN1 › Quầy vàng") và dòng phụ (số dòng, số dòng đã tích, Bỏ chọn). */
export default function ListTitle({ path, subtitle, picked, onUnpick }: { path: string[]; subtitle: string; picked: number; onUnpick: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-[340px] min-w-0 shrink">
      <h1 className="flex min-w-0 items-baseline gap-1.5 text-[15px] font-semibold text-ink">
        {path.map((s, i) => (
          <span key={i} title={s} className={`truncate ${i < path.length - 1 ? "font-normal text-stone-500" : ""}`}>
            {s}
            {i < path.length - 1 && <span className="ml-1.5 text-stone-300">›</span>}
          </span>
        ))}
      </h1>
      <p className="flex items-center gap-1.5 text-xs whitespace-nowrap text-stone-500">
        {subtitle}
        {picked > 0 && (
          <>
            <span className="text-stone-300">·</span>
            <span className="font-semibold text-ink">{t("common.picked", { count: picked })}</span>
            <button type="button" onClick={onUnpick} className="underline underline-offset-2 hover:text-ink">
              {t("common.unpick")}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
