import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ModalProps {
  title: string;
  subtitle?: ReactNode;
  /** Biểu tượng tròn bên trái tiêu đề. */
  icon: ReactNode;
  /** Thêm vào bên phải tiêu đề (vd. nhãn trạng thái). */
  aside?: ReactNode;
  /** Bề rộng tối đa, px. */
  width: number;
  onClose: () => void;
  /** Có thì hộp thoại là một form: Enter / nút submit gọi hàm này. */
  onSubmit?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Khung hộp thoại dùng chung: nền mờ, tiêu đề có biểu tượng, nút đóng, Esc để đóng, phần thân cuộn được. */
export default function Modal({ title, subtitle, icon, aside, width, onClose, onSubmit, footer, children }: ModalProps) {
  const { t } = useTranslation();
  const id = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const body = (
    <>
      <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-gold">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`} className="truncate font-semibold text-ink">
            {title}
          </h2>
          {subtitle && <p className="truncate text-xs text-stone-400">{subtitle}</p>}
        </div>
        {aside}
        <button type="button" onClick={onClose} aria-label={t("common.close")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
          <X size={18} />
        </button>
      </div>
      {children}
      {footer}
    </>
  );
  const shell = "animate-popover-in flex max-h-full flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-[0_30px_80px_-24px_rgb(19_41_75/0.6)]";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      {onSubmit ? (
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          style={{ width: `min(${width}px, 100%)` }}
          className={shell}
        >
          {body}
        </form>
      ) : (
        <div role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} style={{ width: `min(${width}px, 100%)` }} className={shell}>
          {body}
        </div>
      )}
    </div>,
    document.body,
  );
}
