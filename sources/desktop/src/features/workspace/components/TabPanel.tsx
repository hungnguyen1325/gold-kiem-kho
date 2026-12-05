import type { ReactNode } from "react";
import { panelDomId, tabDomId, type TabId } from "../lib/tabs";

/** Content of one tab. Inactive panels stay mounted (only hidden) so switching tabs keeps their state. */
export default function TabPanel({ id, active, children }: { id: TabId; active: TabId; children: ReactNode }) {
  return (
    <main
      role="tabpanel"
      id={panelDomId(id)}
      aria-labelledby={tabDomId(id)}
      hidden={id !== active}
      className={`workspace-panel relative min-h-0 flex-1 overflow-auto bg-ivory ${id === active ? "animate-content-in" : ""}`}
    >
      <div aria-hidden="true" className="panel-loading-track pointer-events-none sticky top-0 z-30 h-0 overflow-visible"><div className="panel-loading-bar h-0.5 w-full origin-left bg-gold" /></div>
      {children}
    </main>
  );
}
