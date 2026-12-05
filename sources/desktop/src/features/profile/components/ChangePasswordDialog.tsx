import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { MIN_PASSWORD } from "../../employees/components/EmployeeDialog";
import { Field, inputBase } from "../../sales/components/ui";
import { changePassword } from "../api";

/** Người đang đăng nhập tự đổi mật khẩu: nhập mật khẩu hiện tại + mật khẩu mới hai lần. */
export default function ChangePasswordDialog({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const { saving, submit } = useToastSubmit();
  const invalid = !current
    ? t("profile.need.current")
    : pw.length < MIN_PASSWORD
      ? t("employees.need.password", { min: MIN_PASSWORD })
      : pw !== confirm
        ? t("employees.need.confirm")
        : pw === current
          ? t("profile.need.different")
          : null;

  return (
    <Modal
      title={t("profile.changePassword")}
      icon={<KeyRound size={18} />}
      width={440}
      onClose={onClose}
      onSubmit={() =>
        void submit(invalid, async () => {
          await changePassword(current, pw);
          onSaved();
        })
      }
      footer={<DialogFooter error={null} hint={t("employees.passwordHint", { min: MIN_PASSWORD })} saving={saving} onClose={onClose} />}
    >
      <div className="flex flex-col gap-2.5 px-5 py-4">
        <Field label={`${t("profile.currentPassword")} *`} htmlFor="me-pw-cur">
          <input id="me-pw-cur" type="password" autoFocus autoComplete="current-password" value={current} maxLength={100} onChange={(e) => setCurrent(e.target.value)} className={inputBase} />
        </Field>
        <Field label={`${t("employees.newPassword")} *`} htmlFor="me-pw-new">
          <input id="me-pw-new" type="password" autoComplete="new-password" value={pw} maxLength={100} onChange={(e) => setPw(e.target.value)} className={inputBase} />
        </Field>
        <Field label={`${t("employees.passwordConfirm")} *`} htmlFor="me-pw-confirm">
          <input id="me-pw-confirm" type="password" autoComplete="new-password" value={confirm} maxLength={100} onChange={(e) => setConfirm(e.target.value)} className={inputBase} />
        </Field>
      </div>
    </Modal>
  );
}
