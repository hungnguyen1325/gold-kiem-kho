import { useTranslation } from "react-i18next";
import { IconRing } from "../../../components/icons/BrandIcons";
import { QUICK_BUY, type QuickItem } from "../lib/reference";
import { card } from "./ui";

/** One-click lines for untagged gold bought in over the counter. */
export default function QuickItems({ onAdd }: { onAdd: (item: QuickItem) => void }) {
  const { t } = useTranslation();

  return (
    <section aria-label={t("sales.quick.title")} className={`${card} flex min-h-[124px] flex-1 flex-col overflow-hidden`}>
      <h2 className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2 text-sm font-semibold text-ink">
        {t("sales.quick.buy")}
      </h2>

      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-2 gap-1 overflow-y-auto p-1.5">
        {QUICK_BUY.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onAdd(item)}
              title={item.name}
              className="group flex h-[46px] w-full items-center gap-2 rounded-md border border-transparent px-1.5 text-left outline-none transition-colors hover:border-line hover:bg-white focus-visible:border-gold focus-visible:bg-white active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 disabled:grayscale"
            >
              <IconRing size={28} className="shrink-0 transition-transform group-hover:scale-110" />
              <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-tight font-medium text-ink">{item.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
