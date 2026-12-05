import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { useTranslation } from "react-i18next";

const appWindow = getCurrentWindow();

function useIsMaximized() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;
    const sync = () => void appWindow.isMaximized().then(setMaximized);

    sync();
    void appWindow.onResized(sync).then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    });
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  return maximized;
}

export type WindowControlsTone = "onBrand" | "default";

/** Minimize / maximize. */
const toneClass: Record<WindowControlsTone, string> = {
  onBrand: "text-paper/85 hover:bg-paper/10 hover:text-paper active:bg-paper/20",
  default: "text-ink/70 hover:bg-ink/[0.07] hover:text-ink active:bg-ink/[0.12]",
};

/** Close: same resting color, Windows-standard red on hover (kept separate so the hover colors never conflict). */
const closeClass: Record<WindowControlsTone, string> = {
  onBrand: "text-paper/85 hover:bg-[#c42b1c] hover:text-white active:bg-[#c42b1c]/80 active:text-white",
  default: "text-ink/70 hover:bg-[#c42b1c] hover:text-white active:bg-[#c42b1c]/80 active:text-white",
};

/** Minimize / maximize / close, Windows 11 style, for a window with `decorations: false`. */
export default function WindowControls({ tone = "default" }: { tone?: WindowControlsTone }) {
  const { t } = useTranslation();
  const maximized = useIsMaximized();
  const layout = "flex h-full w-[46px] items-center justify-center transition-colors outline-none";
  const base = `${layout} ${toneClass[tone]}`;

  return (
    <div className="flex h-full shrink-0 items-stretch">
      <button type="button" tabIndex={-1} className={base} title={t("window.minimize")} onClick={() => void appWindow.minimize()}>
        <Minus size={16} strokeWidth={1.5} />
      </button>
      <button
        type="button"
        tabIndex={-1}
        className={base}
        title={maximized ? t("window.restore") : t("window.maximize")}
        onClick={() => void appWindow.toggleMaximize()}
      >
        {maximized ? <Copy size={13} strokeWidth={1.5} className="-scale-x-100" /> : <Square size={13} strokeWidth={1.5} />}
      </button>
      <button
        type="button"
        tabIndex={-1}
        className={`${layout} ${closeClass[tone]}`}
        title={t("window.close")}
        onClick={() => void appWindow.close()}
      >
        <X size={17} strokeWidth={1.5} />
      </button>
    </div>
  );
}
