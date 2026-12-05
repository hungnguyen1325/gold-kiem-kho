import type { ComponentType } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconActionDiscard, IconActionNew, IconActionPrint, IconActionSave, IconActionSearch, type ActionIconProps } from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import type { TranslationKeys } from "../../../libs/i18n";
import { card } from "../../sales/components/ui";

export type ReceiptAction = "new" | "save" | "list" | "printTags" | "cancel";

interface ReceiptActionsProps {
  /** Đang lập phiếu mới. */
  editing: boolean;
  /** Đang hiện một phiếu đã lưu: in được tem. */
  hasSaved: boolean;
  saving: boolean;
  printing: boolean;
  onAction: (a: ReceiptAction) => void;
}

/** Thanh nút dưới cùng, cùng kiểu Mua bán: nút đầu là "Phiếu mới" khi chưa lập phiếu, thành "Lưu phiếu" khi đang lập. */
export default function ReceiptActions({ editing, hasSaved, saving, printing, onAction }: ReceiptActionsProps) {
  const { t } = useTranslation();
  const saved = !editing && hasSaved;

  return (
    <div className={`${card} flex shrink-0 items-center gap-1 px-1.5 py-1.5`}>
      {editing ? (
        <button
          type="button"
          disabled={saving}
          onClick={() => onAction("save")}
          title={`${t("receipts.action.save")} (F5)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none transition-colors hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 active:translate-y-px disabled:opacity-70"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <IconActionSave accent={PAPER} />}
          {t("receipts.action.save")}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAction("new")}
          title={`${t("receipts.action.new")} (F4)`}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none transition-colors hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 active:translate-y-px"
        >
          <IconActionNew ink={PAPER} />
          {t("receipts.action.new")}
        </button>
      )}
      <Btn icon={IconActionSearch} label="receipts.action.list" keyHint="F12" onClick={() => onAction("list")} disabled={editing} />
      <Sep />
      <button
        type="button"
        disabled={!saved || printing}
        onClick={() => onAction("printTags")}
        title={`${t("receipts.action.printTags")} (F7)`}
        className="flex h-9 items-center gap-1.5 rounded-md border border-gold/50 bg-gold/[0.08] px-3 text-sm font-semibold whitespace-nowrap text-ink outline-none transition-colors hover:border-gold hover:bg-gold/20 focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:border-line disabled:bg-transparent disabled:opacity-40 disabled:grayscale"
      >
        {printing ? <Loader2 size={16} className="animate-spin" /> : <IconActionPrint ink={INK} />}
        {t("receipts.action.printTags")}
      </button>
      <span className="flex-1" />
      <Btn icon={IconActionDiscard} label="receipts.action.cancel" keyHint="F11" onClick={() => onAction("cancel")} disabled={!editing || saving} />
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
  label: TranslationKeys;
  keyHint: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={`${t(label)} (${keyHint})`}
      className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-stone-700 outline-none transition-colors hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 disabled:grayscale disabled:hover:bg-transparent"
    >
      <Icon ink={INK} />
      {t(label)}
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-6 w-px bg-line" />;
