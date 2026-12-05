import { useCallback, useRef, useState, type ComponentType } from "react";
import { ChevronUp, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  IconActionDelete,
  IconActionDiscard,
  IconActionDraft,
  IconActionEdit,
  IconActionEInvoice,
  IconActionNew,
  IconActionPrint,
  IconActionSave,
  IconActionSearch,
  type ActionIconProps,
} from "../../../components/icons/ActionIcons";
import { INK, PAPER } from "../../../components/icons/BrandIcons";
import useDismiss from "../../../components/ui/useDismiss";
import type { TranslationKeys } from "../../../libs/i18n";
import { card } from "./ui";

export type PrintKind = "payment" | "bill" | "invoice" | "warranty" | "draft" | "einvoice" | "idCard";
export type BarAction = "new" | "save" | "edit" | "search" | "cancel" | "removeLine" | "einvoice" | "draftExport" | "delete";

/** idle: nothing can be typed (blank, or the last saved invoice shown read-only). new / edit: the form is open. */
export type SalesStatus = "idle" | "new" | "edit";

const PRINTS: PrintKind[] = ["payment", "bill", "invoice", "warranty", "draft", "einvoice", "idCard"];

interface ActionBarProps {
  status: SalesStatus;
  /** A saved invoice is on screen (idle): it can be printed, edited or deleted. */
  hasSaved: boolean;
  onAction: (a: BarAction) => void;
  onPrint: (kind: PrintKind) => void;
  printOpen: boolean;
  onPrintOpen: (open: boolean) => void;
}

/**
 * Bottom toolbar. The first button is "Thêm mới" while the form is locked and becomes "Lưu"
 * while an invoice is being entered or edited.
 */
export default function ActionBar({ status, hasSaved, onAction, onPrint, printOpen, onPrintOpen }: ActionBarProps) {
  const { t } = useTranslation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const editing = status !== "idle";
  const saved = !editing && hasSaved;

  // Deleting needs a second press within 3 s.
  const onDelete = () => {
    if (confirmDelete) {
      window.clearTimeout(timer.current);
      setConfirmDelete(false);
      onAction("delete");
      return;
    }
    setConfirmDelete(true);
    timer.current = window.setTimeout(() => setConfirmDelete(false), 3000);
  };

  return (
    <div className={`${card} flex shrink-0 items-center gap-1 px-1.5 py-1.5`}>
      {editing ? (
        <button
          type="button"
          onClick={() => onAction("save")}
          title={t("sales.action.save")}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none transition-colors hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 active:translate-y-px"
        >
          <IconActionSave accent={PAPER} />
          {t("sales.action.save")}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAction("new")}
          title={t("sales.action.new")}
          className="flex h-9 min-w-[124px] items-center justify-center gap-2 rounded-md bg-ink px-3.5 text-sm font-semibold whitespace-nowrap text-paper outline-none transition-colors hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 active:translate-y-px"
        >
          <IconActionNew ink={PAPER} />
          {t("sales.action.new")}
        </button>
      )}
      <Btn icon={IconActionEdit} label="sales.action.edit" onClick={() => onAction("edit")} disabled={!saved} />
      <Btn icon={IconActionSearch} label="sales.action.search" onClick={() => onAction("search")} disabled={editing} />
      <Sep />
      <PrintMenu open={printOpen} onOpen={onPrintOpen} onPrint={onPrint} disabled={!saved} />
      <Btn icon={IconActionEInvoice} label="sales.action.einvoice" onClick={() => onAction("einvoice")} disabled={!saved} />
      <Btn icon={IconActionDraft} label="sales.action.draftExport" onClick={() => onAction("draftExport")} disabled={!saved} />
      <span className="flex-1" />
      <Btn icon={IconActionDiscard} label="sales.action.cancel" onClick={() => onAction("cancel")} disabled={!editing} />
      <Sep />
      <button
        type="button"
        onClick={onDelete}
        disabled={!saved}
        className={`flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-40 ${
          confirmDelete ? "bg-red-600 text-white" : "text-red-600 hover:bg-red-50"
        }`}
      >
        <IconActionDelete ink={confirmDelete ? PAPER : "#dc2626"} accent={confirmDelete ? "#f87171" : "#fecaca"} />
        {t(confirmDelete ? "sales.confirmDelete" : "sales.action.delete")}
      </button>
    </div>
  );
}

function Btn({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: ComponentType<ActionIconProps>;
  label: TranslationKeys;
  onClick: () => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={t(label)}
      className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-stone-700 outline-none transition-colors hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-35 disabled:grayscale disabled:hover:bg-transparent"
    >
      <Icon ink={INK} />
      {t(label)}
    </button>
  );
}

const Sep = () => <span aria-hidden className="mx-1 h-6 w-px bg-line" />;

function PrintMenu({ open, onOpen, onPrint, disabled }: { open: boolean; onOpen: (o: boolean) => void; onPrint: (k: PrintKind) => void; disabled: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onOpen(false), [onOpen]);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onOpen(!open)}
        title={t("sales.action.print")}
        className={`flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 disabled:cursor-not-allowed disabled:opacity-40 ${
          open ? "bg-ink text-paper" : "text-stone-700 hover:bg-ivory hover:text-ink"
        }`}
      >
        <IconActionPrint ink={open ? PAPER : undefined} />
        {t("sales.action.print")}
        <ChevronUp size={14} className={`transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
      {open && (
        <ul
          role="menu"
          className="animate-popover-in absolute bottom-full left-0 z-40 mb-1.5 w-60 origin-bottom-left overflow-hidden rounded-xl border border-line bg-paper py-1 shadow-[0_-18px_48px_-20px_rgb(19_41_75/0.5)]"
        >
          {PRINTS.map((k, i) => (
            <li key={k} role="none">
              <button
                type="button"
                role="menuitem"
                autoFocus={i === 0}
                onClick={() => {
                  onPrint(k);
                  onOpen(false);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-sm text-ink outline-none hover:bg-ivory focus-visible:bg-ivory"
              >
                <FileText size={15} className="text-stone-400" />
                <span className="flex-1">{t(`sales.print.${k}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
