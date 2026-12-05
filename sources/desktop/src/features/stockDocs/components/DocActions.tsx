import { useEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  IconActionDelete,
  IconActionDiscard,
  IconActionNew,
  IconActionRemoveLine,
  IconActionSave,
  IconActionSearch,
  type ActionIconProps,
} from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import { card } from "../../sales/components/ui";

interface DocActionsProps {
  /** Đang lập phiếu: nút đầu là "Lưu", ngược lại là "Thêm mới". */
  editing: boolean;
  /** Có phiếu đã lưu trên màn (đang khóa): xóa được. */
  hasSaved: boolean;
  busy?: boolean;
  onNew: () => void;
  onSave: () => void;
  onSearch: () => void;
  /** Bỏ dòng đang chọn (F8); không truyền = không có nút. */
  onRemoveLine?: () => void;
  onCancel: () => void;
  onDelete: () => void;
  /** Chữ trên nút xóa (vd. "Xóa phiếu"). */
  deleteLabel: string;
}

/**
 * Thanh nút dưới đáy màn lập phiếu, cùng kiểu với màn bán hàng:
 * [Thêm mới F4 | Lưu F5] [Tìm kiếm F12] [Xóa dòng F8] …… [Bỏ qua F11] | [Xóa] (bấm 2 lần trong 3 giây).
 */
export default function DocActions(p: DocActionsProps) {
  const { t } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const saved = !p.editing && p.hasSaved;
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onDelete = () => {
    if (confirm) {
      window.clearTimeout(timer.current);
      setConfirm(false);
      p.onDelete();
      return;
    }
    setConfirm(true);
    timer.current = window.setTimeout(() => setConfirm(false), 3000);
  };

  return (
    <div className={`${card} flex shrink-0 items-center gap-1 px-1.5 py-1.5`}>
      {p.editing ? (
        <button
          type="button"
          onClick={p.onSave}
          disabled={p.busy}
          title={`${t("sales.action.save")} (F5)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none transition-colors hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 active:translate-y-px disabled:opacity-70"
        >
          <IconActionSave accent={PAPER} />
          {t("sales.action.save")}
        </button>
      ) : (
        <button
          type="button"
          onClick={p.onNew}
          disabled={p.busy}
          title={`${t("sales.action.new")} (F4)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none transition-colors hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 active:translate-y-px disabled:opacity-70"
        >
          <IconActionNew ink={PAPER} />
          {t("sales.action.new")}
        </button>
      )}
      <Btn icon={IconActionSearch} label={t("sales.action.search")} keyHint="F12" onClick={p.onSearch} disabled={p.editing} />
      {p.onRemoveLine && <Btn icon={IconActionRemoveLine} label={t("sales.action.removeLine")} keyHint="F8" onClick={p.onRemoveLine} disabled={!p.editing} />}
      <span className="flex-1" />
      <Btn icon={IconActionDiscard} label={t("sales.action.cancel")} keyHint="F11" onClick={p.onCancel} disabled={!p.editing} />
      <span aria-hidden className="mx-1 h-6 w-px bg-line" />
      <button
        type="button"
        onClick={onDelete}
        disabled={!saved || p.busy}
        className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-40 ${
          confirm ? "bg-red-600 text-white" : "text-red-600 hover:bg-red-50"
        }`}
      >
        <IconActionDelete ink={confirm ? PAPER : "#dc2626"} accent={confirm ? "#f87171" : "#fecaca"} />
        {confirm ? t("sales.confirmDelete") : p.deleteLabel}
      </button>
    </div>
  );
}

function Btn({
  icon: Icon,
  label,
  keyHint,
  onClick,
  disabled,
}: {
  icon: ComponentType<ActionIconProps>;
  label: string;
  keyHint: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={`${label} (${keyHint})`}
      className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-stone-700 outline-none transition-colors hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 disabled:grayscale disabled:hover:bg-transparent"
    >
      <Icon ink={INK} />
      {label}
    </button>
  );
}

/**
 * Phím tắt của màn lập phiếu: chỉ chạy khi tab đang hiện (tab ẩn vẫn còn trong DOM).
 * `keys` dựng lại mỗi lần render để hàm luôn thấy trạng thái mới nhất.
 */
export function useDocShortcuts(root: React.RefObject<HTMLElement | null>, keys: Record<string, () => void>) {
  const ref = useRef(keys);
  ref.current = keys;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.key in ref.current) || e.ctrlKey || e.altKey || e.metaKey) return;
      if (!root.current || root.current.closest<HTMLElement>("[role=tabpanel]")?.hidden) return;
      // Hộp thoại đang mở trên màn: để phím cho hộp thoại.
      if (document.querySelector("[role=dialog][aria-modal=true]")) return;
      e.preventDefault(); // F5 tải lại webview, F11 toàn màn hình, F12 mở devtools.
      (document.activeElement as HTMLElement | null)?.blur?.();
      setTimeout(() => ref.current[e.key]?.());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [root]);
}
