import { useTranslation } from "react-i18next";
import { IconReports, IconStock, IconStocktake, LogoMark } from "../../../components/icons/BrandIcons";
import type { TranslationKeys } from "../../../libs/i18n";
import { rise } from "../lib/rise";

const FEATURES: { icon: typeof IconStock; key: TranslationKeys }[] = [
  { icon: IconStock, key: "auth.hero.feature1" },
  { icon: IconStocktake, key: "auth.hero.feature2" },
  { icon: IconReports, key: "auth.hero.feature3" },
];

/** Navy brand side of the login screen (hidden on narrow windows). */
export default function BrandPanel() {
  const { t } = useTranslation();
  return (
    <aside className="animate-login-panel relative hidden w-[46%] max-w-[600px] flex-col justify-between overflow-hidden bg-ink p-10 text-paper lg:flex">
      <Sunburst />

      <div {...rise(1, 250)} className="animate-login-rise relative flex items-center gap-3">
        <span className="animate-float flex size-12 items-center justify-center rounded-full bg-paper ring-1 ring-gold ring-offset-[3px] ring-offset-ink">
          <LogoMark size={32} />
        </span>
        <span className="text-lg font-semibold tracking-tight">{t("app.name")}</span>
      </div>

      <div className="relative">
        <p {...rise(2, 250)} className="animate-login-rise text-[11px] font-semibold tracking-[0.24em] text-gold uppercase">
          {t("auth.hero.kicker")}
        </p>
        <h2 {...rise(3, 250)} className="animate-login-rise mt-3 max-w-md text-[34px] leading-[1.15] font-semibold tracking-tight">
          {t("auth.hero.title")}
        </h2>
        <ul className="mt-9 space-y-4">
          {FEATURES.map(({ icon: Icon, key }, i) => (
            <li key={key} {...rise(5 + i * 1.5, 250)} className="animate-login-rise flex items-center gap-3.5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper">
                <Icon size={28} />
              </span>
              <span className="text-[15px] text-paper/85">{t(key)}</span>
            </li>
          ))}
        </ul>
      </div>

      <p {...rise(10, 250)} className="animate-login-rise relative text-xs tracking-wider text-paper/45">
        © {new Date().getFullYear()} {t("app.name")}
      </p>
    </aside>
  );
}

/** Art Deco fan: rays draw themselves in, the dashed ring turns slowly. */
function Sunburst() {
  const rays = Array.from({ length: 19 }, (_, i) => {
    const a = Math.PI + (i / 18) * (Math.PI / 2);
    return `M200 200L${(200 + 320 * Math.cos(a)).toFixed(1)} ${(200 + 320 * Math.sin(a)).toFixed(1)}`;
  });
  return (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      className="pointer-events-none absolute -right-6 -bottom-6 size-[min(560px,90%)] [mask-image:linear-gradient(to_right,transparent,black_45%)]"
      fill="none"
      stroke="#E2B04A"
    >
      {rays.map((d, i) => (
        <path key={i} d={d} pathLength={1} strokeDasharray="1" strokeWidth={0.6} strokeOpacity={0.3} className="animate-ray" style={{ animationDelay: `${300 + i * 45}ms` }} />
      ))}
      <circle cx={200} cy={200} r={60} strokeWidth={0.8} strokeOpacity={0.45} />
      <circle cx={200} cy={200} r={104} strokeWidth={2} strokeOpacity={0.5} />
      <g className="animate-spin-slow" style={{ transformOrigin: "200px 200px", transformBox: "view-box" }}>
        <circle cx={200} cy={200} r={112} strokeWidth={0.9} strokeOpacity={0.55} strokeDasharray="1.5 5" />
      </g>
      <circle cx={200} cy={200} r={150} strokeWidth={0.8} strokeOpacity={0.35} />
    </svg>
  );
}
