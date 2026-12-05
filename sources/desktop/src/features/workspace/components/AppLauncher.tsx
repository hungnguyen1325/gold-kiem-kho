import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { useTranslation } from "react-i18next";
import { focusRing } from "../../../components/ui/IconButton";
import useDismiss from "../../../components/ui/useDismiss";
import { MODULE_GROUPS, MODULES, type ModuleId } from "../../modules/lib/modules";
import { isBuilt } from "../lib/screens";

interface AppLauncherProps {
  onOpen: (id: ModuleId) => void;
  /** Go to the pinned "Functions" tab. */
  onShowAll: () => void;
}

/** Header "apps" button: a Chrome-style popover with every function, grouped. (Searching lives in the header search box: "/".) */
export default function AppLauncher({ onOpen, onShowAll }: AppLauncherProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close);

  const groups = MODULE_GROUPS.map((g) => ({ ...g, items: MODULES.filter((m) => m.group === g.id) }));

  const pick = (id: ModuleId) => {
    onOpen(id);
    close();
  };

  // Arrow keys move between tiles by position on screen (rows differ in length between groups).
  // From the apps button, the first arrow key press enters the grid.
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!open || !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    const tiles = Array.from(gridRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    const i = tiles.indexOf(document.activeElement as HTMLButtonElement);
    e.preventDefault();
    if (i < 0) {
      tiles[0]?.focus();
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      tiles[i + (e.key === "ArrowRight" ? 1 : -1)]?.focus();
      return;
    }
    const cur = tiles[i].getBoundingClientRect();
    const down = e.key === "ArrowDown";
    const rowTops = tiles
      .map((b) => b.getBoundingClientRect())
      .filter((r) => (down ? r.top > cur.bottom - 1 : r.bottom < cur.top + 1))
      .map((r) => r.top);
    if (rowTops.length === 0) return;
    const rowTop = down ? Math.min(...rowTops) : Math.max(...rowTops);
    const cx = cur.left + cur.width / 2;
    const row = tiles.filter((b) => b.getBoundingClientRect().top === rowTop);
    const dist = (b: HTMLButtonElement) => Math.abs(b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2 - cx);
    row.reduce((a, b) => (dist(b) < dist(a) ? b : a)).focus();
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={onGridKey}>
      <button
        type="button"
        title={t("titlebar.apps")}
        aria-label={t("titlebar.apps")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className={`relative flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/15 hover:text-white active:bg-white/25 ${
          open ? "bg-white/20 text-white" : "text-white/90"
        } ${focusRing.onBrand}`}
      >
        <LayoutGrid size={20} strokeWidth={1.75} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("titlebar.apps")}
          data-tauri-drag-region="false"
          className="animate-popover-in absolute top-full right-0 z-50 mt-2 flex max-h-[calc(100vh-4.5rem)] w-[min(640px,calc(100vw-1rem))] origin-top-right flex-col overflow-hidden rounded-2xl border border-line bg-paper text-ink shadow-[0_24px_60px_-20px_rgb(19_41_75/0.5)]"
        >
          {/* functions, grouped like the Functions page */}
          <div ref={gridRef} className="min-h-0 flex-1 overflow-y-auto px-3 pt-1 pb-3">
            {groups.map((g) => (
              <section key={g.id} aria-label={t(g.label)}>
                <h3 className="sticky top-0 z-10 flex items-center gap-2 bg-paper pt-3 pb-1.5 text-[11px] font-semibold tracking-[0.16em] text-gold-deep uppercase">
                  {t(g.label)}
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </h3>
                {/* 7 per row = the largest group, so each group fits on one line when there is room. */}
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(82px,1fr))] gap-1">
                  {g.items.map((m) => {
                    // Chưa có màn hình: xám, không bấm được.
                    const soon = !isBuilt(m.id);
                    return (
                      <li key={m.id} title={soon ? `${t(m.desc)} · ${t("start.notBuilt")}` : undefined}>
                        <button
                          type="button"
                          title={soon ? undefined : t(m.desc)}
                          disabled={soon}
                          onClick={() => pick(m.id)}
                          className="group flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center outline-none transition-colors hover:bg-ivory focus-visible:bg-ivory focus-visible:ring-2 focus-visible:ring-gold disabled:pointer-events-none disabled:opacity-40 disabled:grayscale"
                        >
                          <m.icon size={34} className="transition-transform duration-200 group-hover:scale-110" />
                          <span className="line-clamp-2 text-[13px] leading-tight font-medium">{t(m.label)}</span>
                          {soon && <span className="text-[10px] leading-none text-stone-500">{t("start.notBuilt")}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onShowAll();
              close();
            }}
            className="group flex shrink-0 items-center justify-center gap-1.5 border-t border-line px-4 py-2.5 text-sm font-medium text-gold-deep outline-none hover:bg-ivory focus-visible:bg-ivory"
          >
            {t("apps.showAll")}
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      )}
    </div>
  );
}
