import { useState } from "react";
import { Banknote, CreditCard, Landmark } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { ActiveField, AreaField, clean, CodeField, TextField } from "../../partners/components/fields";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import type { PaymentKind, PaymentMethod, PaymentMethodInput, PostingRule } from "../lib/types";

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

/** Thêm / sửa hình thức thanh toán. Mã không đổi sau khi lưu. */
export default function PaymentMethodDialog({ row, rules, onSave, onClose }: {
  row: PaymentMethod | null;
  rules: PostingRule[];
  onSave: (input: PaymentMethodInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<PaymentMethodInput>(() =>
    row
      ? { code: row.code, name: row.name, kind: row.kind, bankName: row.bankName, accountNumber: row.accountNumber, accountHolder: row.accountHolder, postingRuleId: row.postingRuleId, sortOrder: row.sortOrder, active: row.active, note: row.note }
      : { code: "", name: "", kind: "BANK", bankName: null, accountNumber: null, accountHolder: null, postingRuleId: null, sortOrder: null, active: true, note: null },
  );
  const set = <K extends keyof PaymentMethodInput>(k: K, v: PaymentMethodInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { saving, submit } = useToastSubmit();
  const bank = f.kind === "BANK";
  const ruleOptions = rules.filter((r) => r.active || r.id === f.postingRuleId);

  const invalid =
    isNew && !f.code.trim()
      ? t("common.codeRequired")
      : isNew && !CODE_RE.test(f.code.trim())
        ? t("common.codeInvalid")
        : !f.name.trim()
          ? t("payMethod.nameRequired")
          : bank && !f.accountNumber?.trim()
            ? t("payMethod.accountRequired")
            : null;

  return (
    <Modal
      title={isNew ? t("payMethod.new") : t("payMethod.edit", { code: row.code })}
      icon={<CreditCard size={18} />}
      width={720}
      onClose={onClose}
      onSubmit={() =>
        void submit(invalid, () =>
          onSave({
            ...f,
            code: isNew ? f.code.trim().toUpperCase() : row.code,
            name: f.name.trim(),
            bankName: bank ? clean(f.bankName) : null,
            accountNumber: bank ? clean(f.accountNumber) : null,
            accountHolder: bank ? clean(f.accountHolder) : null,
            note: clean(f.note),
          }),
        )
      }
      footer={<DialogFooter error={null} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("payMethod.info")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <CodeField id="pm-code" autoFocus={isNew} value={f.code} onChange={(v) => set("code", v)} locked={!isNew} invalid={false} />
            <TextField id="pm-name" label={`${t("payMethod.col.name")} *`} value={f.name} max={100} onChange={(v) => set("name", v)} className="col-span-2" inputClass="font-medium" />
            <ActiveField id="pm-active" value={f.active} onChange={(v) => set("active", v)} />
            <Field label={t("payMethod.col.kind")} className="col-span-2">
              <div className="flex h-9 gap-1 rounded-md border border-line bg-white p-1">
                {(["CASH", "BANK"] as PaymentKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={f.kind === k}
                    onClick={() => set("kind", k)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${f.kind === k ? "bg-ink text-paper" : "text-stone-600 hover:bg-ivory"}`}
                  >
                    {k === "CASH" ? <Banknote size={15} /> : <Landmark size={15} />}
                    {t(`payMethod.kind.${k}`)}
                  </button>
                ))}
              </div>
            </Field>
            <Field label={t("payMethod.col.rule")} htmlFor="pm-rule" className="col-span-2">
              <select id="pm-rule" value={f.postingRuleId ?? ""} onChange={(e) => set("postingRuleId", e.target.value || null)} className={selectBase}>
                <option value="">{t("payMethod.noRule")}</option>
                {ruleOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </FormSection>

        {bank && (
          <FormSection title={t("payMethod.bankInfo")}>
            <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
              <TextField id="pm-bank" label={t("payMethod.col.bank")} value={f.bankName} max={100} onChange={(v) => set("bankName", v)} />
              <TextField id="pm-account" label={`${t("payMethod.col.accountNumber")} *`} value={f.accountNumber} max={50} onChange={(v) => set("accountNumber", v)} inputClass="tabular-nums" />
              <TextField id="pm-holder" label={t("payMethod.col.holder")} value={f.accountHolder} onChange={(v) => set("accountHolder", v.toUpperCase())} className="col-span-2" />
            </div>
          </FormSection>
        )}

        <FormSection title={t("payMethod.other")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <Field label={t("payMethod.col.sort")} htmlFor="pm-sort">
              <input
                id="pm-sort"
                type="number"
                min={0}
                value={f.sortOrder ?? ""}
                placeholder={t("payMethod.sortAuto")}
                onChange={(e) => set("sortOrder", e.target.value === "" ? null : Math.max(0, Math.trunc(Number(e.target.value))))}
                className={`${inputBase} tabular-nums`}
              />
            </Field>
            <AreaField id="pm-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-3" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}
