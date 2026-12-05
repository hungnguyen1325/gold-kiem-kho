import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { Field, inputBase } from "../../sales/components/ui";
import type { Employee } from "../api";
import { MIN_PASSWORD } from "./EmployeeDialog";

/** Đặt lại mật khẩu cho một nhân viên (nhập hai lần). */
export default function PasswordDialog({ employee, onSave, onClose }: { employee: Employee; onSave: (password: string) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const { saving, submit } = useToastSubmit();
  const invalid = pw.length < MIN_PASSWORD ? t("employees.need.password", { min: MIN_PASSWORD }) : pw !== confirm ? t("employees.need.confirm") : null;

  return (
    <Modal
      title={t("employees.resetPassword")}
      subtitle={`${employee.username}${employee.fullName ? ` · ${employee.fullName}` : ""}`}
      icon={<KeyRound size={18} />}
      width={440}
      onClose={onClose}
      onSubmit={() => void submit(invalid, () => onSave(pw))}
      footer={<DialogFooter error={null} hint={t("employees.passwordHint", { min: MIN_PASSWORD })} saving={saving} onClose={onClose} />}
    >
      <div className="flex flex-col gap-2.5 px-5 py-4">
        <Field label={`${t("employees.newPassword")} *`} htmlFor="pw-new">
          <input id="pw-new" type="password" autoFocus autoComplete="new-password" value={pw} maxLength={100} onChange={(e) => setPw(e.target.value)} className={inputBase} />
        </Field>
        <Field label={`${t("employees.passwordConfirm")} *`} htmlFor="pw-confirm">
          <input id="pw-confirm" type="password" autoComplete="new-password" value={confirm} maxLength={100} onChange={(e) => setConfirm(e.target.value)} className={inputBase} />
        </Field>
      </div>
    </Modal>
  );
}
