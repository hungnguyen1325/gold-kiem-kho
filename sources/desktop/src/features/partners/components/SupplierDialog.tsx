import { useState } from "react";
import { Factory } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CODE_RE } from "../../../components/ui/CodeGroupDialog";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import Modal from "../../../components/ui/Modal";
import { fmtDateTime } from "../../products/lib/catalog";
import type { PartnerDialogProps } from "../PartnerPage";
import type { Supplier, SupplierInput } from "../lib/types";
import { ActiveField, AreaField, BranchField, clean, CodeField, GroupField, TextField, useSubmit } from "./fields";

const PHONE_RE = /^[0-9+ .()-]*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "Thêm / sửa nhà cung cấp". Đã lưu thì không đổi chi nhánh và mã. */
export default function SupplierDialog({ row, branches, groups, defaultBranchId, defaultGroupId, onSave, onClose }: PartnerDialogProps<Supplier, SupplierInput>) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<SupplierInput>(() =>
    row
      ? { ...row }
      : {
          branchId: defaultBranchId ?? "",
          groupId: defaultGroupId,
          code: "",
          name: "",
          contactPerson: null,
          phone: null,
          email: null,
          address: null,
          taxCode: null,
          note: null,
          active: true,
        },
  );
  const set = <K extends keyof SupplierInput>(k: K, v: SupplierInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { submitted, saving, serverError, submit } = useSubmit();

  const errors = {
    branchId: !f.branchId ? t("common.branchRequired") : null,
    code: !isNew ? null : !f.code.trim() ? t("common.codeRequired") : !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : null,
    name: !f.name.trim() ? t("suppliers.dialog.nameRequired") : null,
    phone: f.phone && !PHONE_RE.test(f.phone) ? t("common.phoneInvalid") : null,
    email: f.email?.trim() && !EMAIL_RE.test(f.email.trim()) ? t("common.emailInvalid") : null,
  };
  const firstError = submitted ? (Object.values(errors).find(Boolean) ?? null) : null;
  const bad = (k: keyof typeof errors) => submitted && !!errors[k];

  const save = () =>
    submit(!Object.values(errors).some(Boolean), () =>
      onSave({
        ...f,
        branchId: isNew ? f.branchId : row.branchId,
        code: isNew ? f.code.trim().toUpperCase() : row.code,
        name: f.name.trim(),
        contactPerson: clean(f.contactPerson),
        phone: clean(f.phone),
        email: clean(f.email),
        address: clean(f.address),
        taxCode: clean(f.taxCode),
        note: clean(f.note),
      }),
    );

  return (
    <Modal
      title={isNew ? t("suppliers.dialog.new") : t("suppliers.dialog.edit", { code: row.code })}
      subtitle={
        row
          ? t("common.dates", { created: fmtDateTime(row.createdAt), createdBy: row.createdBy ?? "—", updated: fmtDateTime(row.updatedAt), updatedBy: row.updatedBy ?? "—" })
          : undefined
      }
      icon={<Factory size={18} />}
      width={740}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={<DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("suppliers.dialog.info")}>
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_max-content] gap-x-3 gap-y-2.5">
            <BranchField id="sup-branch" branches={branches} value={f.branchId} onChange={(v) => set("branchId", v)} locked={!isNew} invalid={bad("branchId")} />
            <GroupField id="sup-group" groups={groups} value={f.groupId} onChange={(v) => set("groupId", v)} />
            <CodeField id="sup-code" autoFocus={isNew} value={f.code} onChange={(v) => set("code", v)} locked={!isNew} invalid={bad("code")} />
            <TextField id="sup-name" label={`${t("suppliers.col.name")} *`} value={f.name} onChange={(v) => set("name", v)} className="col-span-2" invalid={bad("name")} inputClass="font-medium" />
            <ActiveField id="sup-active" value={f.active} onChange={(v) => set("active", v)} activeLabel={t("common.trading")} inactiveLabel={t("common.notTrading")} />
          </div>
        </FormSection>

        <FormSection title={t("suppliers.dialog.contact")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <TextField id="sup-contact" label={t("suppliers.col.contact")} value={f.contactPerson} onChange={(v) => set("contactPerson", v)} />
            <TextField id="sup-phone" label={t("common.phone")} type="tel" value={f.phone} max={20} onChange={(v) => set("phone", v)} invalid={bad("phone")} inputClass="tabular-nums" />
            <TextField id="sup-email" label={t("common.email")} type="email" value={f.email} onChange={(v) => set("email", v)} invalid={bad("email")} />
            <TextField id="sup-tax" label={t("common.taxCode")} value={f.taxCode} max={20} onChange={(v) => set("taxCode", v)} inputClass="tabular-nums" />
            <AreaField id="sup-address" label={t("common.address")} value={f.address} onChange={(v) => set("address", v)} className="col-span-2" />
            <AreaField id="sup-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-2" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}
