import type { CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isBuilt } from "../lib/screens";
import { getModule, MODULE_GROUPS, MODULES, type ModuleGroup, type ModuleId, type ModuleInfo } from "../../modules/lib/modules";

interface FunctionsTabProps {
  userName?: string;
  onOpen: (id: ModuleId) => void;
}

/** Card shape inside a zone: hero 2×2 · tall 1×2 · wide 2×1 · small 1×1. */
type CardSize = "hero" | "tall" | "wide" | "small";

interface Zone {
  group: ModuleGroup;
  numeral: string;
  /** Inner bento grid of the zone. */
  cols: number;
  rows: number;
  /** Placement of the zone on the 9-column page grid. */
  area: string;
  /** Cards in placement order (grid-flow-dense fills the zone with no holes). */
  /** Optional 3rd item: a fixed placement class (e.g. a right-side hero), which must come first. */
  cards: [ModuleId, CardSize, string?][];
}

/**
 * One zone per group, each a hand-packed bento led by the group's main function (the navy hero):
 *
 *   I. SALES (4×3)                    II. WAREHOUSE (5×3)
 *   sales   sales   orders  wholes.   receipts receipts stock    issues   issues
 *   sales   sales   orders  buyback   receipts receipts stock    relabel  transfer
 *   returns returns custom. custom.   stktake  stktake  products products transfer
 *
 *   III. FINANCE (4×2)                     IV. SYSTEM (5×2): declarations + tools
 *   ledger  reports cashbook cashbook      employees warehouses suppliers prices prices
 *   ledger  shift   cashbook cashbook      employees overview   overview  prices prices
 *
 * Row 2 puts its heroes on the right so the four navy banners are staggered, not stacked.
 *
 * Titlebar tools (settings, assistant, messages, notifications, help) are not on the page: they open from their header buttons.
 * The "admin" group (branches, payment accounts, audit log) is only in the header's apps menu.
 */
const ZONES: Zone[] = [
  {
    group: "sales",
    numeral: "I",
    cols: 4,
    rows: 3,
    area: "col-span-4 row-start-1",
    cards: [
      ["sales", "hero"],
      ["orders", "tall"],
      ["wholesale", "small"],
      ["buyback", "small"],
      ["returns", "wide"],
      ["customers", "wide"],
    ],
  },
  {
    group: "warehouse",
    numeral: "II",
    cols: 5,
    rows: 3,
    area: "col-span-5 row-start-1",
    cards: [
      ["receipts", "hero"],
      ["stock", "tall"],
      ["issues", "wide"],
      ["relabel", "small"],
      ["transfer", "tall"],
      ["stocktake", "wide"],
      ["products", "wide"],
    ],
  },
  {
    group: "finance",
    numeral: "III",
    cols: 4,
    rows: 2,
    area: "col-span-4 row-start-2",
    cards: [
      ["cashbook", "hero", "col-start-3"],
      ["ledger", "tall"],
      ["reports", "small"],
      ["shiftReport", "small"],
    ],
  },
  {
    group: "system",
    numeral: "IV",
    cols: 5,
    rows: 2,
    area: "col-span-5 row-start-2",
    cards: [
      ["priceList", "hero", "col-start-4"],
      ["employees", "tall"],
      ["warehouses", "small"],
      ["suppliers", "small"],
      ["overview", "wide"],
    ],
  },
];

/** Modules reachable elsewhere (header buttons), deliberately not placed on the page. */
const NOT_ON_PAGE: ModuleId[] = ["settings", "assistant", "messages", "notifications", "help"];

if (import.meta.env.DEV) {
  const placed = new Set<ModuleId>([...NOT_ON_PAGE, ...ZONES.flatMap((z) => z.cards.map(([id]) => id))]);
  const missing = MODULES.filter((m) => m.group !== "admin" && !placed.has(m.id)).map((m) => m.id);
  if (missing.length) console.warn("[FunctionsTab] modules not placed in any zone:", missing);
}

const SPAN: Record<CardSize, string> = {
  hero: "col-span-2 row-span-2",
  tall: "row-span-2",
  wide: "col-span-2",
  small: "",
};

/** Hero banner (each zone's main function): one treatment for all — navy with gold linework. */
const HERO = { bg: "bg-ink", fg: "text-paper", muted: "text-paper/65", accent: "text-gold", line: "#E2B04A", ring: "ring-gold ring-offset-ink" };

const GROUP_LABEL = Object.fromEntries(MODULE_GROUPS.map((g) => [g.id, g.label])) as Record<
  ModuleGroup,
  (typeof MODULE_GROUPS)[number]["label"]
>;

/** Paper card with an Art Deco double rule (outer border + inset hairline). */
const cardBase =
  "disabled:pointer-events-none disabled:opacity-50 disabled:grayscale animate-card-in group [container-type:size] relative flex overflow-hidden rounded-md text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-ivory active:scale-[0.99]";
const paperCard =
  "border border-line bg-paper shadow-[inset_0_0_0_3px_var(--color-paper),inset_0_0_0_4px_#efe6d5] hover:border-gold hover:shadow-[inset_0_0_0_3px_var(--color-paper),inset_0_0_0_4px_var(--color-gold)]";

/** Content of the pinned first tab: functions split into one zone per group. */
export default function FunctionsTab({ userName, onOpen }: FunctionsTabProps) {
  const { t, i18n } = useTranslation();
  const today = new Date().toLocaleDateString(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  let index = 0; // running card index, for the staggered entrance

  return (
    // Fills the tab exactly: zones stretch to the window, no page scroll.
    <div className="flex h-full min-h-[560px] flex-col px-6 pt-5 pb-6">
      <header className="mb-4 flex shrink-0 items-end justify-between gap-6 border-b border-line pb-3">
        <h1 className="text-2xl leading-none font-semibold tracking-tight text-ink">{t("start.title", { name: userName ?? "" })}</h1>
        <p className="text-xs tracking-[0.14em] text-stone-500 uppercase">
          {today} <span className="mx-1.5 text-gold">◆</span> {t("start.subtitle")}
        </p>
      </header>

      {/* Row 1 holds three card rows, row 2 two: every card row ends up about the same height. */}
      <div className="grid min-h-0 flex-1 grid-cols-9 grid-rows-[minmax(0,3fr)_minmax(0,2.05fr)] gap-x-6 gap-y-4">
        {ZONES.map((z) => {
          const gridStyle: CSSProperties = {
            gridTemplateColumns: `repeat(${z.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${z.rows}, minmax(0, 1fr))`,
          };
          return (
            <section key={z.group} aria-label={t(GROUP_LABEL[z.group])} className={`flex min-h-0 flex-col ${z.area}`}>
              <h2 className="mb-2.5 flex shrink-0 items-center gap-3">
                <span className="text-sm font-semibold text-gold-deep">{z.numeral}.</span>
                <span className="text-[17px] leading-none font-semibold text-ink">{t(GROUP_LABEL[z.group])}</span>
                <span aria-hidden className="h-px flex-1 bg-line" />
                <span className="text-[11px] tracking-[0.14em] text-stone-500 uppercase">
                  {t("start.count", { count: z.cards.length })}
                </span>
              </h2>
              <div className="grid min-h-0 flex-1 grid-flow-dense gap-2.5" style={gridStyle}>
                {z.cards.map(([id, size, place]) => {
                  index += 1;
                  return <Card key={id} module={getModule(id)} size={size} place={place} index={index} onOpen={onOpen} />;
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Art Deco fan rising from the bottom-right corner. */
function Sunburst({ color }: { color: string }) {
  const rays = Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI + (i / 14) * (Math.PI / 2);
    return [200 + 300 * Math.cos(a), 200 + 300 * Math.sin(a)];
  });
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      preserveAspectRatio="xMaxYMax meet"
      className="pointer-events-none absolute right-0 bottom-0 h-[82%] w-auto [mask-image:linear-gradient(to_right,transparent,black_55%)]"
      fill="none"
      stroke={color}
    >
      {rays.map(([x, y], i) => (
        <line key={i} x1={200} y1={200} x2={x} y2={y} strokeWidth={0.7} strokeOpacity={0.28} />
      ))}
      {[46, 92, 138].map((r) => (
        <circle key={r} cx={200} cy={200} r={r} strokeWidth={r === 92 ? 2.2 : 0.8} strokeOpacity={0.45} />
      ))}
      <circle cx={200} cy={200} r={98} strokeWidth={0.8} strokeOpacity={0.45} />
    </svg>
  );
}

function Card({
  module: m,
  size,
  place = "",
  index,
  onOpen,
}: {
  module: ModuleInfo;
  size: CardSize;
  place?: string;
  index: number;
  onOpen: (id: ModuleId) => void;
}) {
  const { t } = useTranslation();
  const Icon = m.icon;
  // Chưa có màn hình: thẻ xám, không bấm được, kèm nhãn "Chưa phát triển".
  const soon = !isBuilt(m.id);
  const common = {
    type: "button" as const,
    onClick: () => onOpen(m.id),
    disabled: soon,
    title: soon ? `${t(m.desc)} · ${t("start.notBuilt")}` : t(m.desc),
    style: { animationDelay: `${index * 35}ms` },
  };
  const soonBadge = soon && (
    <span className="absolute top-2 right-2 z-10 rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-stone-600 uppercase">
      {t("start.notBuilt")}
    </span>
  );
  const goldBar = (
    <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-gold transition-transform duration-300 group-hover:scale-x-100" />
  );

  if (size === "hero") {
    const th = HERO;
    return (
      <button {...common} className={`${cardBase} ${SPAN.hero} ${place} flex-col justify-between p-[clamp(14px,8cqh,24px)] ${th.bg} ${th.fg}`}>
        {soonBadge}
        <Sunburst color={th.line} />

        <div className="relative flex items-start justify-between">
          <span
            className={`flex size-[clamp(48px,30cqh,92px)] items-center justify-center rounded-full bg-paper ring-1 ring-offset-4 transition-transform duration-300 group-hover:rotate-[-6deg] ${th.ring}`}
          >
            <Icon className="size-[66%]" />
          </span>
          <span />
        </div>

        <div className="relative">
          <p className={`cq-hero-hide text-[11px] font-semibold tracking-[0.2em] uppercase ${th.accent}`}>{t(GROUP_LABEL[m.group])}</p>
          <p className="mt-1 text-[clamp(22px,13cqh,36px)] leading-tight font-semibold tracking-tight">{t(m.label)}</p>
          <p className={`cq-hero-hide mt-2 text-[15px] ${th.muted}`}>{t(m.desc)}</p>
          <p className={`mt-[clamp(6px,4cqh,14px)] inline-flex items-center gap-1.5 border-b border-current pb-0.5 text-sm font-medium ${th.accent}`}>
            {t("start.open")}
            <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
          </p>
        </div>
      </button>
    );
  }

  if (size === "tall") {
    return (
      <button {...common} className={`${cardBase} ${paperCard} ${SPAN.tall} flex-col`}>
        {soonBadge}
        <div className="relative flex flex-1 items-center justify-center">
          <span aria-hidden className="absolute size-[min(56cqh,72cqw)] rounded-full bg-ivory" />
          <Icon className="relative size-[clamp(30px,30cqh,76px)] transition-transform duration-300 group-hover:scale-105" />
        </div>
        <div className="mx-3 border-t border-dashed border-line py-[clamp(8px,5cqh,14px)]">
          <p className="text-[17px] leading-tight font-semibold text-ink">{t(m.label)}</p>
          <p className="cq-tall-hide mt-1 line-clamp-2 text-[13px] leading-snug text-stone-500">{t(m.desc)}</p>
        </div>
        {goldBar}
      </button>
    );
  }

  if (size === "wide") {
    return (
      <button {...common} className={`${cardBase} ${paperCard} ${SPAN.wide} items-center gap-4 pr-8 pl-5`}>
        {soonBadge}
        <Icon className="size-[clamp(34px,58cqh,64px)] shrink-0 transition-transform duration-300 group-hover:scale-105" />
        <span aria-hidden className="h-[46%] w-px shrink-0 bg-line" />
        <span className="min-w-0">
          <span className="block text-[17px] leading-tight font-semibold text-ink">{t(m.label)}</span>
          <span className="cq-short-hide mt-1 line-clamp-2 block text-[13px] leading-snug text-stone-500">{t(m.desc)}</span>
        </span>
        <ArrowRight
          size={16}
          className="absolute top-1/2 right-3 -translate-x-1 -translate-y-1/2 text-gold-deep opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100"
        />
        {goldBar}
      </button>
    );
  }

  return (
    <button {...common} className={`${cardBase} ${paperCard} flex-col items-center justify-center gap-[clamp(4px,6cqh,10px)] p-2`}>
      {soonBadge}
      <Icon className="size-[clamp(26px,46cqh,54px)] transition-transform duration-300 group-hover:scale-105" />
      <span className="text-center text-[15px] leading-tight font-semibold text-ink">{t(m.label)}</span>
      {goldBar}
    </button>
  );
}
