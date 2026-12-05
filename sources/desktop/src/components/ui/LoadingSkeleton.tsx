import { useTranslation } from "react-i18next";

/** Neutral placeholders keep the page structure visible while its data is loading. */
export default function LoadingSkeleton() {
  const { t } = useTranslation();
  return <div role="status" aria-live="polite" data-loading="true" className="animate-content-in w-full self-stretch p-4 sm:p-5">
    <span className="sr-only">{t("common.loading")}</span>
    <div aria-hidden="true" className="space-y-4">
      <div className="flex items-center justify-between gap-6"><div className="space-y-2"><div className="loading-skeleton h-5 w-44 rounded" /><div className="loading-skeleton h-3 w-60 max-w-full rounded" /></div><div className="loading-skeleton h-9 w-24 rounded-md" /></div>
      <div className="flex flex-wrap gap-3 rounded-xl border border-line bg-paper p-4"><div className="loading-skeleton h-9 w-36 rounded-md" /><div className="loading-skeleton h-9 w-36 rounded-md" /><div className="loading-skeleton h-9 min-w-24 flex-1 rounded-md" /></div>
      <div className="overflow-hidden rounded-xl border border-line bg-paper">
        <div className="grid grid-cols-4 gap-6 border-b border-line bg-ivory/60 px-4 py-4">{[0, 1, 2, 3].map(i => <div key={i} className="loading-skeleton h-3 rounded" />)}</div>
        {[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="grid grid-cols-4 gap-6 border-b border-line/40 px-4 py-4 last:border-0"><div className="loading-skeleton h-3 w-3/4 rounded" /><div className="loading-skeleton h-3 rounded" /><div className="loading-skeleton h-3 w-2/3 rounded" /><div className="loading-skeleton h-3 w-1/2 justify-self-end rounded" /></div>)}
      </div>
    </div>
  </div>;
}
