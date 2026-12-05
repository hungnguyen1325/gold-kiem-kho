import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogWindow from "../win/DialogWindow";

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

/**
 * Hộp thoại dùng chung: tiêu đề có biểu tượng, Esc để đóng, phần thân cuộn được.
 * Trong app desktop mở thành cửa sổ riêng với titlebar của hệ thống (xem DialogWindow).
 */
export default function Modal({ title, subtitle, icon, aside, width, onClose, onSubmit, footer, children }: ModalProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <DialogWindow title={title} width={width} onClose={onClose}>
      {({ className, style, windowed }) => {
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
              {!windowed && (
                <button type="button" onClick={onClose} aria-label={t("common.close")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
                  <X size={18} />
                </button>
              )}
            </div>
            {children}
            {footer}
          </>
        );
        return onSubmit ? (
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
            style={style}
            className={className}
          >
            {body}
          </form>
        ) : (
          <div role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} style={style} className={className}>
            {body}
          </div>
        );
      }}
    </DialogWindow>
  );
}
