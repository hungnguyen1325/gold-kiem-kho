import { useCallback, useEffect, useReducer } from "react";
import type { ModuleId } from "../../modules/lib/modules";
import { INITIAL_TABS, tabsReducer, type TabId } from "./tabs";

/** Chrome-style tabs: a pinned functions tab followed by the modules the user opened. */
export default function useTabs() {
  const [state, dispatch] = useReducer(tabsReducer, INITIAL_TABS);

  // Ctrl+W closes the active tab, Ctrl+Tab / Ctrl+Shift+Tab switch tabs.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === "Tab") {
        e.preventDefault();
        dispatch({ type: "cycle", dir: e.shiftKey ? -1 : 1 });
      } else if (e.key.toLowerCase() === "w" && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: "closeActive" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return {
    tabs: state.open,
    active: state.active,
    openTab: useCallback((id: ModuleId) => dispatch({ type: "open", id }), []),
    closeTab: useCallback((id: ModuleId) => dispatch({ type: "close", id }), []),
    activate: useCallback((id: TabId) => dispatch({ type: "activate", id }), []),
  };
}
