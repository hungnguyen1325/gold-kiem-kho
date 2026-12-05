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
      className="min-h-0 flex-1 overflow-auto bg-ivory"
    >
      {children}
    </main>
  );
}
