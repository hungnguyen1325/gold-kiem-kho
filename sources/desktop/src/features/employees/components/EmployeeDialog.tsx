import { useState } from "react";
import { UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import FormSection from "../../../components/ui/FormSection";
import { useToastSubmit } from "../../../components/ui/ListPage";
import Modal from "../../../components/ui/Modal";
import { fmtDateTime } from "../../products/lib/catalog";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import type { AccountStatus, Employee, EmployeeInput } from "../api";
import ProfileFields, { cleanProfile, profileInvalid } from "./ProfileFields";

const USER_RE = /^[A-Za-z0-9._-]+$/;
export const MIN_PASSWORD = 6;

/** Thêm / sửa nhân viên. Tên đăng nhập không đổi sau khi lưu; mật khẩu chỉ nhập khi thêm. */
export default function EmployeeDialog({ row, onSave, onClose }: { row: Employee | null; onSave: (input: EmployeeInput) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const isNew = row === null;
  const [f, setF] = useState<EmployeeInput>(() =>
    row
      ? { username: row.username, password: null, fullName: row.fullName ?? "", phone: row.phone, email: row.email, gender: row.gender, birthDate: row.birthDate, address: row.address, status: row.status }
      : { username: "", password: "", fullName: "", phone: null, email: null, gender: null, birthDate: null, address: null, status: "ACTIVE" },
  );
  const [confirm, setConfirm] = useState("");
  const set = <K extends keyof EmployeeInput>(k: K, v: EmployeeInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { saving, submit } = useToastSubmit();
  const self = row?.self ?? false;

  const username = (f.username ?? "").trim();
  const invalid = isNew && !username
    ? t("employees.need.username")
    : isNew && !USER_RE.test(username)
      ? t("employees.need.usernameFormat")
      : isNew && (f.password ?? "").length < MIN_PASSWORD
        ? t("employees.need.password", { min: MIN_PASSWORD })
        : isNew && f.password !== confirm
          ? t("employees.need.confirm")
          : profileInvalid(f, t);

  return (
    <Modal
      title={isNew ? t("employees.new") : t("employees.edit", { name: row.username })}
      subtitle={row ? `${t("employees.col.lastLogin")}: ${row.lastLoginAt ? fmtDateTime(row.lastLoginAt) : t("employees.never")}` : undefined}
      icon={<UserRound size={18} />}
      width={720}
      onClose={onClose}
      onSubmit={() =>
        void submit(invalid, () =>
          onSave({
            ...cleanProfile(f),
            username: isNew ? username : row.username,
            password: isNew ? f.password : null,
          }),
        )
      }
      footer={<DialogFooter error={null} saving={saving} onClose={onClose} />}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <FormSection title={t("employees.account")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <Field label={isNew ? `${t("employees.col.username")} *` : t("employees.col.username")} htmlFor="emp-user">
              <input
                id="emp-user"
                autoFocus={isNew}
                value={f.username ?? ""}
                readOnly={!isNew}
                tabIndex={isNew ? undefined : -1}
                title={isNew ? undefined : t("employees.usernameLocked")}
                maxLength={100}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => set("username", e.target.value.toLowerCase())}
                className={`${inputBase} font-semibold ${isNew ? "" : "cursor-not-allowed bg-ivory! text-stone-500"}`}
              />
            </Field>
            {isNew && (
              <>
                <Field label={`${t("employees.password")} *`} htmlFor="emp-pw">
                  <input id="emp-pw" type="password" autoComplete="new-password" value={f.password ?? ""} maxLength={100} onChange={(e) => set("password", e.target.value)} className={inputBase} />
                </Field>
                <Field label={`${t("employees.passwordConfirm")} *`} htmlFor="emp-pw2">
                  <input id="emp-pw2" type="password" autoComplete="new-password" value={confirm} maxLength={100} onChange={(e) => setConfirm(e.target.value)} className={inputBase} />
                </Field>
              </>
            )}
            <Field label={t("common.status")} htmlFor="emp-status" className={isNew ? "" : "col-span-3"}>
              <select
                id="emp-status"
                value={f.status}
                disabled={self}
                title={self ? t("employees.selfLocked") : undefined}
                onChange={(e) => set("status", e.target.value as AccountStatus)}
                className={`${selectBase} ${isNew ? "" : "max-w-[220px]"}`}
              >
                {(["ACTIVE", "LOCKED", "DISABLED"] as AccountStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {t(`employees.status.${s}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </FormSection>

        <ProfileFields f={f} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} idPrefix="emp" />
      </div>
    </Modal>
  );
}
