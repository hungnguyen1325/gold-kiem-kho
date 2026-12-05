import { useMemo, useState } from "react";
import { Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { ActiveField, AreaField, clean, CodeField, TextField } from "../../partners/components/fields";
import { Field } from "../../sales/components/ui";
import type { LedgerAccount, PostingRule, PostingRuleInput } from "../lib/types";
import { Check } from "./AccountDialog";

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

/** Thêm / sửa định khoản tự động. Mã không đổi sau khi lưu. */
export default function RuleDialog({ row, accounts, onSave, onClose }: {
  row: PostingRule | null;
  accounts: LedgerAccount[];
  onSave: (input: PostingRuleInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<PostingRuleInput>(() =>
    row
      ? { code: row.code, name: row.name, accountId: row.accountId, useSell: row.useSell, useBuy: row.useBuy, active: row.active, note: row.note }
      : { code: "", name: "", accountId: null, useSell: false, useBuy: false, active: true, note: null },
  );
  const set = <K extends keyof PostingRuleInput>(k: K, v: PostingRuleInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { saving, submit } = useToastSubmit();
  const accountOptions = useMemo<ComboOption[]>(
    () =>
      accounts
        .filter((a) => a.active || a.id === f.accountId)
        .sort((a, b) => a.code.localeCompare(b.code, "vi", { numeric: true }))
        .map((a) => ({ id: a.id, label: `${a.code} · ${a.name}` })),
    [accounts, f.accountId],
  );

  const invalid = isNew && !f.code.trim() ? t("common.codeRequired") : isNew && !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : !f.name.trim() ? t("ledger.rule.nameRequired") : null;

  return (
    <Modal
      title={isNew ? t("ledger.rule.new") : t("ledger.rule.edit", { code: row.code })}
      icon={<Workflow size={18} />}
      width={680}
      onClose={onClose}
      onSubmit={() => void submit(invalid, () => onSave({ ...f, code: isNew ? f.code.trim().toUpperCase() : row.code, name: f.name.trim(), note: clean(f.note) }))}
      footer={<DialogFooter error={null} hint={t("ledger.rule.hint")} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("ledger.dialog.info")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <CodeField id="rule-code" autoFocus={isNew} value={f.code} onChange={(v) => set("code", v)} locked={!isNew} invalid={false} />
            <TextField id="rule-name" label={`${t("ledger.rule.name")} *`} value={f.name} max={300} onChange={(v) => set("name", v)} className="col-span-3" inputClass="font-medium" />
            <Field label={t("ledger.rule.account")} className="col-span-2">
              <ComboInput label={t("ledger.rule.account")} options={accountOptions} value={f.accountId ?? ""} onChange={(v) => set("accountId", v || null)} placeholder={t("ledger.rule.noAccount")} />
            </Field>
            <Check label={t("ledger.rule.useSell")} hint={t("ledger.rule.useSellHint")} value={f.useSell} onChange={(v) => set("useSell", v)} />
            <Check label={t("ledger.rule.useBuy")} hint={t("ledger.rule.useBuyHint")} value={f.useBuy} onChange={(v) => set("useBuy", v)} />
            <ActiveField id="rule-active" value={f.active} onChange={(v) => set("active", v)} />
            <AreaField id="rule-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-3" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}
