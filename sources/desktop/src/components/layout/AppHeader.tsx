import {
  Bell,
  Bot,
  CircleHelp,
  Grip,
  KeyRound,
  MessageCircleMore,
  LogOut,
  Settings,
  User,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../icons/BrandIcons";
import IconButton, { focusRing } from "../ui/IconButton";
import useDismiss from "../ui/useDismiss";
import TitleBar from "../win/TitleBar";

/** Các nút trên titlebar có tab riêng (trùng mã chức năng). */
export type HeaderTool = "assistant" | "settings" | "messages" | "notifications" | "help";

export interface AppHeaderProps {
  /** Branch picker next to the logo (rendered by the workspace, which knows the branches). */
  branch?: ReactNode;
  unreadMessages?: number;
  avatarUrl?: string;
  userName?: string;
  onLogout?: () => void;
  /** Mở hộp thoại thông tin cá nhân. */
  onOpenProfile?: () => void;
  /** Mở hộp thoại tự đổi mật khẩu. */
  onChangePassword?: () => void;
  onOpenMenu?: () => void;
  /** Nút công cụ trên titlebar: mỗi nút mở tab riêng của nó. */
  onOpenTool?: (tool: HeaderTool) => void;
  /** The search box in the middle (rendered by the workspace, which knows the modules). */
  search?: ReactNode;
  /** The apps button + popover (rendered by the workspace, which knows the modules). */
  apps?: ReactNode;
}

export default function AppHeader({
  branch,
  unreadMessages = 0,
  avatarUrl,
  userName,
  onLogout,
  onOpenProfile,
  onChangePassword,
  onOpenMenu,
  onOpenTool,
  search,
  apps,
}: AppHeaderProps) {
  const { t } = useTranslation();

  return (
    <TitleBar
      variant="brand"
      className="h-12"
      // TẠM THỜI không dùng 3 nút thu nhỏ / phóng to / đóng trên header. Bật lại: xóa dòng `controls={false}` bên dưới.
      controls={false}
      start={
        <>
          <IconButton tone="onBrand" icon={Grip} label={t("titlebar.menu")} onClick={onOpenMenu} />
          <span className="pointer-events-none mx-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-paper ring-1 ring-gold/70">
            <LogoMark size={22} />
          </span>
          {branch}
        </>
      }
      center={search}
      end={
        <>
          <div className="flex items-center gap-1">
            <IconButton tone="onBrand" icon={Bot} label={t("titlebar.assistant")} onClick={() => onOpenTool?.("assistant")} />
            <IconButton tone="onBrand" icon={Settings} label={t("titlebar.settings")} onClick={() => onOpenTool?.("settings")} />
            <IconButton
              tone="onBrand"
              icon={MessageCircleMore}
              label={t("titlebar.messages")}
              onClick={() => onOpenTool?.("messages")}
              badge={unreadMessages > 0 ? (unreadMessages > 99 ? "99+" : unreadMessages) : undefined}
            />
            <IconButton tone="onBrand" icon={Bell} label={t("titlebar.notifications")} onClick={() => onOpenTool?.("notifications")} />
            <IconButton tone="onBrand" icon={CircleHelp} label={t("titlebar.help")} onClick={() => onOpenTool?.("help")} className="max-xl:hidden" />
            {apps}
          </div>

          <span aria-hidden className="h-6 w-px shrink-0 bg-white/25" />

          <AccountMenu avatarUrl={avatarUrl} userName={userName} onLogout={onLogout} onOpenProfile={onOpenProfile} onChangePassword={onChangePassword} />
        </>
      }
    />
  );
}

function AccountMenu({
  avatarUrl,
  userName,
  onLogout,
  onOpenProfile,
  onChangePassword,
}: Pick<AppHeaderProps, "avatarUrl" | "userName" | "onLogout" | "onOpenProfile" | "onChangePassword">) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(rootRef, open, close);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        title={t("titlebar.account")}
        aria-label={t("titlebar.account")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/20 ring-1 ring-white/40 transition hover:bg-white/30 hover:ring-white/70 ${focusRing.onBrand}`}
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          <User size={18} strokeWidth={1.75} />
        )}
      </button>

      {open && (
        <div
          role="menu"
          data-tauri-drag-region="false"
          className="absolute top-full right-0 z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 text-slate-700 shadow-lg"
        >
          {userName && (
            <div className="border-b border-slate-100 px-3 pt-1.5 pb-2.5">
              <p className="text-xs text-slate-500">{t("titlebar.account")}</p>
              <p className="truncate text-sm font-medium text-slate-900">{userName}</p>
            </div>
          )}
          {onOpenProfile && <MenuItem icon={UserRound} label={t("profile.title")} onSelect={onOpenProfile} close={close} className="mt-1" />}
          {onChangePassword && <MenuItem icon={KeyRound} label={t("profile.changePassword")} onSelect={onChangePassword} close={close} />}
          {onLogout && (
            <MenuItem icon={LogOut} label={t("auth.logout")} onSelect={onLogout} close={close} className="mt-1 border-t border-slate-100 text-red-600 hover:bg-red-50!" />
          )}
        </div>
      )}
    </div>
  );
}

/** Một mục trong menu tài khoản: đóng menu rồi gọi `onSelect`. */
function MenuItem({ icon: Icon, label, onSelect, close, className = "" }: { icon: LucideIcon; label: string; onSelect: () => void; close: () => void; className?: string }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        close();
        onSelect();
      }}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-slate-50 ${className}`}
    >
      <Icon size={16} />
      {label}
    </button>
  );
}
