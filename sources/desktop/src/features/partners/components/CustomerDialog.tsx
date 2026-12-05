import { useState } from "react";
import { UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import Modal from "../../../components/ui/Modal";
import { fmtDateTime } from "../../products/lib/catalog";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import type { PartnerDialogProps } from "../PartnerPage";
import type { Customer, CustomerInput, Gender } from "../lib/types";
import { ActiveField, AreaField, BranchField, clean, CodeField, GroupField, TextField, useSubmit } from "./fields";

const CODE_RE = /^[A-Za-z0-9_.-]*$/;
const PHONE_RE = /^[0-9+ .()-]*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENDERS: Gender[] = ["MALE", "FEMALE", "OTHER"];

/** "Thêm / sửa khách hàng". Thêm mới bỏ trống mã thì lấy số điện thoại; đã lưu thì không đổi chi nhánh và mã. */
export default function CustomerDialog({ row, branches, groups, defaultBranchId, defaultGroupId, onSave, onClose }: PartnerDialogProps<Customer, CustomerInput>) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<CustomerInput>(() =>
    row
      ? { ...row }
      : {
          branchId: defaultBranchId ?? "",
          groupId: defaultGroupId,
          code: "",
          fullName: "",
          phone: null,
          email: null,
          gender: null,
          birthDate: null,
          address: null,
          idCardNumber: null,
          idCardIssuedDate: null,
          idCardIssuedPlace: null,
          taxCode: null,
          note: null,
          active: true,
        },
  );
  const set = <K extends keyof CustomerInput>(k: K, v: CustomerInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { submitted, saving, serverError, submit } = useSubmit();

  const errors = {
    branchId: !f.branchId ? t("common.branchRequired") : null,
    code: !isNew ? null : !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : !f.code.trim() && !f.phone?.trim() ? t("customers.dialog.codeOrPhone") : null,
    fullName: !f.fullName.trim() ? t("customers.dialog.nameRequired") : null,
    phone: f.phone && !PHONE_RE.test(f.phone) ? t("common.phoneInvalid") : null,
    email: f.email?.trim() && !EMAIL_RE.test(f.email.trim()) ? t("common.emailInvalid") : null,
  };
  const firstError = submitted ? (Object.values(errors).find(Boolean) ?? null) : null;
  const bad = (k: keyof typeof errors) => submitted && !!errors[k];
  const today = new Date().toISOString().slice(0, 10);

  const save = () =>
    submit(!Object.values(errors).some(Boolean), () =>
      onSave({
        ...f,
        branchId: isNew ? f.branchId : row.branchId,
        code: isNew ? f.code.trim().toUpperCase() : row.code,
        fullName: f.fullName.trim(),
        phone: clean(f.phone),
        email: clean(f.email),
        birthDate: f.birthDate || null,
        address: clean(f.address),
        idCardNumber: clean(f.idCardNumber),
        idCardIssuedDate: f.idCardIssuedDate || null,
        idCardIssuedPlace: clean(f.idCardIssuedPlace),
        taxCode: clean(f.taxCode),
        note: clean(f.note),
      }),
    );

  return (
    <Modal
      title={isNew ? t("customers.dialog.new") : t("customers.dialog.edit", { code: row.code })}
      subtitle={
        row
          ? t("common.dates", { created: fmtDateTime(row.createdAt), createdBy: row.createdBy ?? "—", updated: fmtDateTime(row.updatedAt), updatedBy: row.updatedBy ?? "—" })
          : undefined
      }
      icon={<UserRound size={18} />}
      width={780}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={<DialogFooter error={firstError ?? serverError} hint={isNew ? t("customers.dialog.hint") : undefined} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("customers.dialog.info")}>
          <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_max-content] gap-x-3 gap-y-2.5">
            <BranchField id="cus-branch" branches={branches} value={f.branchId} onChange={(v) => set("branchId", v)} locked={!isNew} invalid={bad("branchId")} />
            <GroupField id="cus-group" groups={groups} value={f.groupId} onChange={(v) => set("groupId", v)} />
            <CodeField
              id="cus-code"
              value={f.code}
              onChange={(v) => set("code", v)}
              locked={!isNew}
              invalid={bad("code")}
              required={false}
              placeholder={isNew ? (f.phone?.replace(/[^0-9A-Za-z]/g, "") || t("customers.dialog.codeAuto")) : undefined}
            />
            <TextField id="cus-name" label={`${t("customers.col.name")} *`} value={f.fullName} onChange={(v) => set("fullName", v)} className="col-span-2" invalid={bad("fullName")} inputClass="font-medium" />
            <ActiveField id="cus-active" value={f.active} onChange={(v) => set("active", v)} activeLabel={t("common.trading")} inactiveLabel={t("common.notTrading")} />
            <TextField id="cus-phone" label={t("common.phone")} type="tel" value={f.phone} max={20} onChange={(v) => set("phone", v)} invalid={bad("phone")} inputClass="tabular-nums" />
            <TextField id="cus-email" label={t("common.email")} type="email" value={f.email} onChange={(v) => set("email", v)} invalid={bad("email")} className="col-span-2" />
            <Field label={t("customers.col.gender")} htmlFor="cus-gender">
              <select id="cus-gender" value={f.gender ?? ""} onChange={(e) => set("gender", (e.target.value || null) as Gender | null)} className={selectBase}>
                <option value="">—</option>
                {GENDERS.map((g) => (
                  <option key={g} value={g}>
                    {t(`customers.gender.${g}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("customers.col.birthDate")} htmlFor="cus-birth">
              <input id="cus-birth" type="date" max={today} value={f.birthDate ?? ""} onChange={(e) => set("birthDate", e.target.value || null)} className={`${inputBase} tabular-nums`} />
            </Field>
          </div>
        </FormSection>

        <FormSection title={t("customers.dialog.idCard")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <TextField id="cus-id" label={t("customers.col.idCard")} value={f.idCardNumber} max={20} onChange={(v) => set("idCardNumber", v)} inputClass="tabular-nums" />
            <TextField id="cus-id-date" label={t("customers.col.idCardDate")} type="date" value={f.idCardIssuedDate} onChange={(v) => set("idCardIssuedDate", v || null)} />
            <TextField id="cus-id-place" label={t("customers.col.idCardPlace")} value={f.idCardIssuedPlace} onChange={(v) => set("idCardIssuedPlace", v)} className="col-span-2" />
          </div>
        </FormSection>

        <FormSection title={t("customers.dialog.more")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <TextField id="cus-tax" label={t("common.taxCode")} value={f.taxCode} max={20} onChange={(v) => set("taxCode", v)} inputClass="tabular-nums" />
            <AreaField id="cus-address" label={t("common.address")} value={f.address} onChange={(v) => set("address", v)} className="col-span-3" />
            <AreaField id="cus-note" label={t("common.note")} value={f.note} onChange={(v) => set("note", v)} className="col-span-4" />
          </div>
        </FormSection>
      </div>
    </Modal>
  );
}
