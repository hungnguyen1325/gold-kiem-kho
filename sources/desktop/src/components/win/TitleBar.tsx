import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../icons/BrandIcons";
import WindowControls from "./WindowControls";

export type TitleBarVariant = "brand" | "plain" | "transparent";

export interface TitleBarProps {
  /** Text next to the logo. Defaults to the app name. Pass `null` to hide the logo + title. */
  title?: ReactNode | null;
  variant?: TitleBarVariant;
  /** Replaces the logo + title on the left. */
  start?: ReactNode;
  center?: ReactNode;
  end?: ReactNode;
  /** Show minimize / maximize / close on the right edge. */
  controls?: boolean;
  className?: string;
}

const variantClass: Record<TitleBarVariant, string> = {
  brand: "bg-brand text-paper",
  plain: "border-b border-line bg-paper text-ink",
  transparent: "bg-transparent text-ink",
};

/**
 * Window chrome that replaces the native title bar (`decorations: false`).
 * Used as-is on the login screen and secondary windows, and as the base of `AppHeader`.
 *
 * `data-tauri-drag-region="deep"`: dragging anywhere moves the window and double-click
 * maximizes, except on interactive elements (button, a, input...), which stay clickable.
 */
export default function TitleBar({
  title,
  variant = "plain",
  start,
  center,
  end,
  controls = true,
  className = "h-10",
}: TitleBarProps) {
  const { t } = useTranslation();

  return (
    <header
      data-tauri-drag-region="deep"
      className={`flex shrink-0 select-none items-center gap-3 pl-3 ${controls ? "" : "pr-3"} ${variantClass[variant]} ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {start ??
          (title !== null && (
            <>
              <LogoMark size={20} className="pointer-events-none shrink-0" />
              <span className="truncate text-[13px] font-medium">{title ?? t("app.name")}</span>
            </>
          ))}
      </div>

      {center && <div className="flex min-w-0 shrink items-center justify-center">{center}</div>}

      <div className="flex flex-1 items-center justify-end gap-3">{end}</div>

      {controls && (
        <div className="-ml-1.5 h-full self-stretch">
          <WindowControls tone={variant === "brand" ? "onBrand" : "default"} />
        </div>
      )}
    </header>
  );
}
