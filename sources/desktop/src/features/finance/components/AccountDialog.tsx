import { useMemo, useState } from "react";
import { BookOpenCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { ActiveField, AreaField, clean, CodeField, TextField } from "../../partners/components/fields";
import { Field } from "../../sales/components/ui";
import type { LedgerAccount, LedgerAccountInput } from "../lib/types";

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

/** Các tài khoản con cháu của `id` (không chọn làm tài khoản cha được). */
function descendants(accounts: LedgerAccount[], id: string): Set<string> {
  const out = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const a of accounts) if (a.parentId && out.has(a.parentId) && !out.has(a.id)) (out.add(a.id), (grew = true));
  }
  return out;
}

/** Thêm / sửa tài khoản kế toán. Số hiệu không đổi sau khi lưu. */
export default function AccountDialog({ row, accounts, onSave, onClose }: {
  row: LedgerAccount | null;
  accounts: LedgerAccount[];
  onSave: (input: LedgerAccountInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<LedgerAccountInput>(() =>
    row ? { code: row.code, name: row.name, parentId: row.parentId, ledger: row.ledger, debt: row.debt, active: row.active, note: row.note } : { code: "", name: "", parentId: null, ledger: true, debt: false, active: true, note: null },
  );
  const set = <K extends keyof LedgerAccountInput>(k: K, v: LedgerAccountInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { saving, submit } = useToastSubmit();
  const blocked = useMemo(() => (row ? descendants(accounts, row.id) : new Set<string>()), [accounts, row]);
  const parentOptions = useMemo<ComboOption[]>(
    () => accounts.filter((a) => !blocked.has(a.id)).sort((a, b) => a.code.localeCompare(b.code, "vi", { numeric: true })).map((a) => ({ id: a.id, label: `${a.code} · ${a.name}` })),
    [accounts, blocked],
  );

  const invalid = isNew && !f.code.trim() ? t("common.codeRequired") : isNew && !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : !f.name.trim() ? t("ledger.nameRequired") : null;

  return (
    <Modal
      title={isNew ? t("ledger.dialog.new") : t("ledger.dialog.edit", { code: row.code })}
      icon={<BookOpenCheck size={18} />}
      width={720}
      onClose={onClose}
      onSubmit={() =>
        void submit(invalid, () =>
          onSave({ ...f, code: isNew ? f.code.trim().toUpperCase() : row.code, name: f.name.trim(), note: clean(f.note) }),
        )
      }
      footer={<DialogFooter error={null} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("ledger.dialog.info")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <CodeField id="acc-code" autoFocus={isNew} value={f.code} onChange={(v) => set("code", v)} locked={!isNew} invalid={false} />
            <TextField id="acc-name" label={`${t("ledger.col.name")} *`} value={f.name} max={300} onChange={(v) => set("name", v)} className="col-span-3" inputClass="font-medium" />
            <Field label={t("ledger.col.parent")} className="col-span-4">
              <ComboInput label={t("ledger.col.parent")} options={parentOptions} value={f.parentId ?? ""} onChange={(v) => set("parentId", v || null)} placeholder={t("ledger.noParent")} />
            </Field>
            <div className="col-span-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Check label={t("ledger.col.ledger")} hint={t("ledger.ledgerHint")} value={f.ledger} onChange={(v) => set("ledger", v)} />
              <Check label={t("ledger.col.debt")} hint={t("ledger.debtHint")} value={f.debt} onChange={(v) => set("debt", v)} />
              <ActiveField id="acc-active" value={f.active} onChange={(v) => set("active", v)} />
            </div>
            <AreaField id="acc-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-4" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}

export function Check({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Field label={label}>
      <label title={hint} className="flex h-9 min-w-max cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-line bg-white px-2.5 text-sm leading-5">
        <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-ink" />
        <span className="text-stone-600">{hint ?? label}</span>
      </label>
    </Field>
  );
}
