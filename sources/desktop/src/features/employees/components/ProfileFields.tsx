import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import FormSection from "../../../components/ui/FormSection";
import { AreaField, clean, TextField } from "../../partners/components/fields";
import { Field, selectBase } from "../../sales/components/ui";
import type { Gender, ProfileInput } from "../api";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+ .()-]*$/;
const GENDERS: Gender[] = ["MALE", "FEMALE", "OTHER"];

/** Lỗi đầu tiên của phần hồ sơ (họ tên, điện thoại, email), hoặc null. */
export function profileInvalid(f: ProfileInput, t: TFunction): string | null {
  if (!f.fullName.trim()) return t("employees.need.fullName");
  if (f.phone && !PHONE_RE.test(f.phone)) return t("common.phoneInvalid");
  if (f.email?.trim() && !EMAIL_RE.test(f.email.trim())) return t("common.emailInvalid");
  return null;
}

/** Chuẩn hóa phần hồ sơ trước khi gửi: bỏ khoảng trắng, chuỗi rỗng thành null. */
export function cleanProfile<T extends ProfileInput>(f: T): T {
  return { ...f, fullName: f.fullName.trim(), phone: clean(f.phone), email: clean(f.email), birthDate: f.birthDate || null, address: clean(f.address) };
}

/** Khối "Hồ sơ" dùng chung cho hộp thoại nhân viên và thông tin cá nhân. */
export default function ProfileFields({ f, onChange, idPrefix }: { f: ProfileInput; onChange: (patch: Partial<ProfileInput>) => void; idPrefix: string }) {
  const { t } = useTranslation();
  const id = (name: string) => `${idPrefix}-${name}`;
  return (
    <FormSection title={t("employees.profile")}>
      <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
        <TextField id={id("name")} label={`${t("employees.col.fullName")} *`} value={f.fullName} onChange={(v) => onChange({ fullName: v })} className="col-span-2" inputClass="font-medium" />
        <Field label={t("employees.col.gender")} htmlFor={id("gender")}>
          <select id={id("gender")} value={f.gender ?? ""} onChange={(e) => onChange({ gender: (e.target.value || null) as Gender | null })} className={selectBase}>
            <option value="" />
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {t(`employees.gender.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <TextField id={id("birth")} type="date" label={t("employees.col.birthDate")} value={f.birthDate} onChange={(v) => onChange({ birthDate: v })} />
        <TextField id={id("phone")} type="tel" label={t("common.phone")} value={f.phone} max={20} onChange={(v) => onChange({ phone: v })} inputClass="tabular-nums" />
        <TextField id={id("email")} type="email" label={t("common.email")} value={f.email} onChange={(v) => onChange({ email: v })} className="col-span-3" />
        <AreaField id={id("address")} label={t("common.address")} value={f.address} onChange={(v) => onChange({ address: v })} className="col-span-4" />
      </div>
    </FormSection>
  );
}
