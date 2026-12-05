import { useEffect, useState } from "react";
import { Loader2, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { errorText } from "../../branches/lib/errors";
import type { Employee, ProfileInput } from "../../employees/api";
import ProfileFields, { cleanProfile, profileInvalid } from "../../employees/components/ProfileFields";
import { lockedInput } from "../../partners/components/fields";
import { fmtDateTime } from "../../products/lib/catalog";
import { Field, inputBase } from "../../sales/components/ui";
import { getProfile, updateProfile } from "../api";

const readOnlyInput = `${inputBase} ${lockedInput}`;

/** Thông tin cá nhân của người đang đăng nhập: xem tài khoản, sửa hồ sơ. */
export default function ProfileDialog({ onSaved, onChangePassword, onClose }: { onSaved: (p: Employee) => void; onChangePassword: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [row, setRow] = useState<Employee | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [f, setF] = useState<ProfileInput>({ fullName: "", phone: null, email: null, gender: null, birthDate: null, address: null });
  const { saving, submit } = useToastSubmit();

  useEffect(() => {
    let alive = true;
    getProfile()
      .then((p) => {
        if (!alive) return;
        setRow(p);
        setF({ fullName: p.fullName ?? "", phone: p.phone, email: p.email, gender: p.gender, birthDate: p.birthDate, address: p.address });
      })
      .catch((err) => alive && setLoadError(errorText(err, t)));
    return () => {
      alive = false;
    };
  }, [t]);

  return (
    <Modal
      title={t("profile.title")}
      subtitle={row ? `${t("employees.col.lastLogin")}: ${row.lastLoginAt ? fmtDateTime(row.lastLoginAt) : t("employees.never")}` : undefined}
      icon={<UserRound size={18} />}
      width={720}
      onClose={onClose}
      onSubmit={() =>
        void submit(row ? profileInvalid(f, t) : t("common.loading"), async () => {
          onSaved(await updateProfile(cleanProfile(f)));
        })
      }
      footer={
        <DialogFooter
          error={null}
          saving={saving}
          onClose={onClose}
          extra={
            <button type="button" onClick={onChangePassword} className="flex h-9 shrink-0 items-center whitespace-nowrap rounded-md border border-line bg-white px-3.5 text-sm text-ink hover:bg-ivory">
              {t("profile.changePassword")}
            </button>
          }
        />
      }
    >
      {!row ? (
        <div className="flex min-h-[200px] items-center justify-center text-sm text-stone-500">
          {loadError ?? <Loader2 size={20} className="animate-spin" />}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <FormSection title={t("employees.account")}>
            <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
              <Field label={t("employees.col.username")} htmlFor="me-user">
                <input id="me-user" value={row.username} readOnly tabIndex={-1} className={`${readOnlyInput} font-semibold`} />
              </Field>
              <Field label={t("common.status")} htmlFor="me-status">
                <input id="me-status" value={t(`employees.status.${row.status}`)} readOnly tabIndex={-1} className={readOnlyInput} />
              </Field>
              <Field label={t("profile.createdAt")} htmlFor="me-created" className="col-span-2">
                <input id="me-created" value={fmtDateTime(row.createdAt)} readOnly tabIndex={-1} className={readOnlyInput} />
              </Field>
            </div>
          </FormSection>
          <ProfileFields f={f} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} idPrefix="me" />
        </div>
      )}
    </Modal>
  );
}
