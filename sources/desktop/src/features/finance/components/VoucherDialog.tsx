import PaymentAccountSelect, { usablePaymentAccount } from "./PaymentAccountSelect";
import { localTimeNow } from "../../../libs/transactionTime";
import EmployeeSelect from "../../employees/components/EmployeeSelect";
import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import ComboInput, { type ComboOption } from "../../../components/ui/ComboInput";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import type { Branch } from "../../branches/lib/types";
import { AreaField, clean, TextField } from "../../partners/components/fields";
import { fmtDateTime } from "../../products/lib/catalog";
import NumberInput from "../../sales/components/NumberInput";
import { Field, inputBase } from "../../sales/components/ui";
import { localToday } from "../../sales/lib/invoice";
import type { CashVoucher, CashVoucherInput, PaymentMethod, PostingRule, VoucherKind } from "../lib/types";

/** Lập / sửa phiếu thu, phiếu chi. Số phiếu do server cấp; sửa thì không đổi chi nhánh và loại phiếu. */
export default function VoucherDialog({ row, kind, branch, methods, rules, onSave, onClose }: {
  row: CashVoucher | null;
  kind: VoucherKind;
  /** Chi nhánh của phiếu (phiếu mới: chi nhánh trên header hoặc chi nhánh chính). */
  branch: Branch | null;
  methods: PaymentMethod[];
  rules: PostingRule[];
  onSave: (input: CashVoucherInput) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNew = row === null;
  const usableMethods = methods.filter((m) => usablePaymentAccount(m) || m.id === row?.paymentMethodId);
  const [f, setF] = useState<CashVoucherInput>(() =>
    row
      ? { transactionTime: row.transactionTime, employeeId: row.employeeId, branchId: row.branchId, kind: row.kind, voucherDate: row.voucherDate, paymentMethodId: row.paymentMethodId, postingRuleId: row.postingRuleId, amount: Number(row.amount), partnerName: row.partnerName, reason: row.reason, note: row.note }
      : { transactionTime: localTimeNow(), branchId: branch?.id ?? "", kind, voucherDate: localToday(), paymentMethodId: usableMethods[0]?.id ?? "", postingRuleId: rules.find(r => r.active)?.id ?? null, amount: 0, partnerName: null, reason: "", note: null },
  );
  const set = <K extends keyof CashVoucherInput>(k: K, v: CashVoucherInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { saving, submit } = useToastSubmit();
  const ruleOptions = useMemo<ComboOption[]>(
    () => rules.filter((r) => r.active || r.id === f.postingRuleId).map((r) => ({ id: r.id, label: `${r.code} · ${r.name}`, hint: r.accountCode ?? undefined })),
    [rules, f.postingRuleId],
  );
  const receipt = f.kind === "RECEIPT";
  const Icon = receipt ? ArrowDownLeft : ArrowUpRight;

  const invalid = !f.branchId
    ? t("common.branchRequired")
    : !f.paymentMethodId
      ? t("cash.need.method")
      : !(f.amount > 0)
        ? t("cash.need.amount")
        : !f.reason.trim()
          ? t("cash.need.reason")
          : f.voucherDate && f.voucherDate > localToday()
            ? t("cash.need.date")
            : null;

  return (
    <Modal
      title={isNew ? t(receipt ? "cash.newReceipt" : "cash.newPayment") : t("cash.edit", { no: row.voucherNo })}
      subtitle={row ? `${branch?.name ?? ""} · ${t("stockDoc.createdBy")}: ${row.createdBy ?? "—"} · ${fmtDateTime(row.createdAt)}` : (branch?.name ?? "")}
      icon={<Icon size={18} />}
      aside={<span className={`rounded px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${receipt ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"}`}>{t(`cash.kind.${f.kind}`)}</span>}
      width={700}
      onClose={onClose}
      onSubmit={() =>
        void submit(invalid, () =>
          onSave({ ...f, transactionTime: row?.transactionTime ?? null, voucherDate: f.voucherDate || null, partnerName: clean(f.partnerName), reason: f.reason.trim(), note: clean(f.note) }),
        )
      }
      footer={<DialogFooter error={null} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("cash.info")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <Field label={t("cash.col.no")}>
              <input readOnly tabIndex={-1} value={row?.voucherNo ?? t("stockDoc.auto")} className={`${inputBase} bg-ivory! font-semibold text-stone-600`} />
            </Field>
            <TextField id="cv-date" type="date" label={`${t("cash.col.date")} *`} value={f.voucherDate} onChange={(v) => set("voucherDate", v)} />
            <Field label={`${t("cash.col.amount")} *`} className="col-span-2">
              <NumberInput
                kind="money"
                label={t("cash.col.amount")}
                value={f.amount}
                onCommit={(v) => set("amount", v)}
                live
                autoFocus={isNew}
                className={`${inputBase} text-right text-base font-semibold tabular-nums ${receipt ? "text-emerald-700" : "text-red-700"}`}
              />
            </Field>
            <TextField id="cv-partner" label={t(receipt ? "cash.payer" : "cash.payee")} value={f.partnerName} onChange={(v) => set("partnerName", v)} className="col-span-2" />
            <Field label={`${t("cash.col.method")} *`} htmlFor="cv-method" className="col-span-2">
              <PaymentAccountSelect methods={methods} value={f.paymentMethodId} onChange={id => setF(prev => ({ ...prev, paymentMethodId: id, postingRuleId: methods.find(m => m.id === id)?.postingRuleId ?? null }))} disabled={saving} />
            </Field>
            <Field label="Nhân viên phụ trách" className="col-span-4"><EmployeeSelect value={f.employeeId} name={row?.employeeName} disabled={saving} onChange={v => set("employeeId", v)} /></Field>
            <TextField id="cv-reason" label={`${t("cash.col.reason")} *`} value={f.reason} max={500} onChange={(v) => set("reason", v)} className="col-span-4" inputClass="font-medium" />
            <Field label={t("cash.col.rule")} className="col-span-2">
              {methods.find(m => m.id === f.paymentMethodId)?.kind === "BANK"
                ? <input readOnly className={inputBase} value={methods.find(m => m.id === f.paymentMethodId)?.postingRuleCode ?? "Chưa gắn định khoản"} />
                : <ComboInput label={t("cash.col.rule")} options={ruleOptions} value={f.postingRuleId ?? ""} onChange={(v) => set("postingRuleId", v || null)} placeholder={t("cash.noRule")} />}
            </Field>
            <AreaField id="cv-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-2" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}
