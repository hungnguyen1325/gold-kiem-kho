import type { ModuleId } from "../../modules/lib/modules";

/** The pinned first tab (the functions grid). It cannot be closed. */
export const HOME_TAB = "home" as const;
export type TabId = ModuleId | typeof HOME_TAB;

export interface TabsState {
  open: ModuleId[];
  active: TabId;
}

export type TabsAction =
  | { type: "open"; id: ModuleId }
  | { type: "close"; id: ModuleId }
  | { type: "closeActive" }
  | { type: "activate"; id: TabId }
  | { type: "cycle"; dir: 1 | -1 };

export const INITIAL_TABS: TabsState = { open: [], active: HOME_TAB };

export const tabDomId = (id: TabId) => `tab-${id}`;
export const panelDomId = (id: TabId) => `tabpanel-${id}`;

function close(s: TabsState, id: ModuleId): TabsState {
  const i = s.open.indexOf(id);
  if (i < 0) return s;
  const open = s.open.filter((x) => x !== id);
  // Like Chrome: closing the active tab activates the one to its right, else to its left.
  const active = s.active !== id ? s.active : (open[i] ?? open[i - 1] ?? HOME_TAB);
  return { open, active };
}

/** Pure tab-state transitions (no React): easy to unit test. */
export function tabsReducer(s: TabsState, a: TabsAction): TabsState {
  switch (a.type) {
    case "open":
      return { open: s.open.includes(a.id) ? s.open : [...s.open, a.id], active: a.id };
    case "close":
      return close(s, a.id);
    case "closeActive":
      return s.active === HOME_TAB ? s : close(s, s.active);
    case "activate":
      return { ...s, active: a.id };
    case "cycle": {
      const order: TabId[] = [HOME_TAB, ...s.open];
      const i = order.indexOf(s.active);
      return { ...s, active: order[(i + a.dir + order.length) % order.length] };
    }
  }
}
