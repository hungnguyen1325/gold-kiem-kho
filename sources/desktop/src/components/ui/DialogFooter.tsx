import type { ReactNode } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

interface DialogFooterProps {
  /** Lỗi cần báo; không có thì hiện gợi ý (mặc định: trường có * là bắt buộc). */
  error: string | null;
  hint?: string;
  saving: boolean;
  onClose: () => void;
  /** Nút thêm, đặt trước nút Lưu. */
  extra?: ReactNode;
  submitLabel?: string;
  /** Hộp thoại chỉ xem: không có nút Lưu, nút Bỏ qua thành Đóng. */
  readOnly?: boolean;
}

/** Chân hộp thoại: thông báo lỗi / gợi ý, Bỏ qua, (nút thêm), Lưu. */
export default function DialogFooter({ error, hint, saving, onClose, extra, submitLabel, readOnly }: DialogFooterProps) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3 border-t border-line bg-ivory/50 px-5 py-3">
      <div className="min-w-[120px] flex-1 text-xs">
        {error ? (
          <p className="flex items-center gap-2 text-red-600">
            <CircleAlert size={15} className="shrink-0" />
            <span className="min-w-0 break-words" title={error}>
              {error}
            </span>
          </p>
        ) : (
          <p className="break-words text-stone-500">{hint ?? (readOnly ? "" : t("common.required"))}</p>
        )}
      </div>
      <button type="button" onClick={onClose} className="flex h-9 shrink-0 items-center whitespace-nowrap rounded-md px-3.5 text-sm text-stone-600 hover:bg-white">
        {readOnly ? t("common.close") : t("common.cancel")}
      </button>
      {extra}
      {!readOnly && (
        <button
          type="submit"
          disabled={saving}
          className="flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-gold px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] hover:bg-[#ecbd5a] active:translate-y-px disabled:opacity-60"
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          {submitLabel ?? t("common.save")}
        </button>
      )}
    </div>
  );
}
