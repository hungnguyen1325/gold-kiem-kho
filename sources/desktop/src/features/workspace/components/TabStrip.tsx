import type { KeyboardEvent, ReactNode } from "react";
import { LayoutGrid, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getModule, type ModuleId } from "../../modules/lib/modules";
import { HOME_TAB, panelDomId, tabDomId, type TabId } from "../lib/tabs";

interface TabStripProps {
  tabs: ModuleId[];
  active: TabId;
  onActivate: (id: TabId) => void;
  onClose: (id: ModuleId) => void;
}

/** Chrome-like tab strip. The active tab merges into the content below it. */
export default function TabStrip({ tabs, active, onActivate, onClose }: TabStripProps) {
  const { t } = useTranslation();
  const order: TabId[] = [HOME_TAB, ...tabs];

  // A thin divider sits between two inactive tabs, as in Chrome.
  const dividerAfter = (i: number) => {
    const next = order[i + 1];
    return next !== undefined && order[i] !== active && next !== active;
  };

  return (
    <div
      role="tablist"
      aria-label={t("tabs.label")}
      className="flex h-10 shrink-0 items-end gap-px overflow-hidden bg-[#E9E2D4] px-2 pt-1.5"
    >
      <Tab
        id={HOME_TAB}
        active={active === HOME_TAB}
        divider={dividerAfter(0)}
        pinned
        title={t("tabs.functions")}
        icon={<LayoutGrid size={16} className="text-gold-deep" />}
        onActivate={onActivate}
      />
      {tabs.map((id, i) => {
        const m = getModule(id);
        return (
          <Tab
            key={id}
            id={id}
            active={active === id}
            divider={dividerAfter(i + 1)}
            title={t(m.label)}
            icon={<m.icon size={18} />}
            onActivate={onActivate}
            onClose={() => onClose(id)}
            closeLabel={t("tabs.close")}
          />
        );
      })}
    </div>
  );
}

interface TabProps {
  id: TabId;
  title: string;
  icon: ReactNode;
  active: boolean;
  divider: boolean;
  pinned?: boolean;
  onActivate: (id: TabId) => void;
  onClose?: () => void;
  closeLabel?: string;
}

function Tab({ id, title, icon, active, divider, pinned, onActivate, onClose, closeLabel }: TabProps) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onActivate(id);
    }
  };

  return (
    <div
      role="tab"
      id={tabDomId(id)}
      aria-selected={active}
      aria-controls={panelDomId(id)}
      tabIndex={active ? 0 : -1}
      title={title}
      onClick={() => onActivate(id)}
      onKeyDown={onKeyDown}
      // Middle-click closes, like Chrome.
      onMouseDown={(e) => e.button === 1 && e.preventDefault()}
      onAuxClick={(e) => e.button === 1 && onClose?.()}
      className={`group relative flex h-[34px] min-w-0 cursor-default items-center gap-2 rounded-t-[10px] pr-2 pl-3 text-[13px] outline-none select-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-inset ${
        pinned ? "shrink-0" : "w-[220px] min-w-[72px] shrink"
      } ${active ? "z-10 bg-ivory font-medium text-ink" : "text-stone-600 hover:bg-white/50 hover:text-ink"}`}
    >
      {active && (
        <>
          {/* Inverted corners joining the active tab to the content area. */}
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-0 -left-2.5 size-2.5 bg-[radial-gradient(circle_at_0_0,transparent_9.5px,var(--color-ivory)_10px)]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2.5 bottom-0 size-2.5 bg-[radial-gradient(circle_at_100%_0,transparent_9.5px,var(--color-ivory)_10px)]"
          />
        </>
      )}

      <span className="flex size-[18px] shrink-0 items-center justify-center">{icon}</span>
      <span className={`min-w-0 flex-1 truncate ${pinned ? "pr-1" : ""}`}>{title}</span>

      {onClose && (
        <button
          type="button"
          tabIndex={-1}
          aria-label={closeLabel}
          title={closeLabel}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="flex size-5 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-300/70 hover:text-slate-900 active:bg-slate-300"
        >
          <X size={13} strokeWidth={2.25} />
        </button>
      )}

      {divider && <span aria-hidden className="absolute top-2 -right-px bottom-2 w-px bg-stone-400/50 group-hover:opacity-0" />}
    </div>
  );
}
