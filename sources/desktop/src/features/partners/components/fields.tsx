import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../../../libs/api";
import { errorText } from "../../branches/lib/errors";
import type { Branch } from "../../branches/lib/types";
import { Field, inputBase, selectBase } from "../../sales/components/ui";

/** Các ô dùng chung của form khách hàng / nhà cung cấp / kho… */

export const lockedInput = "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!";
export const badInput = "border-red-400! bg-red-50! focus:ring-red-200!";

/** Chi nhánh sở hữu: chọn được khi thêm, khóa khi sửa. Chi nhánh ngừng hoạt động chỉ hiện khi là chi nhánh đang có. */
export function BranchField({ id, branches, value, onChange, locked, invalid, className = "col-span-2" }: {
  id: string;
  branches: Branch[];
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
  invalid: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const options = branches.filter((b) => b.active || b.id === value);
  return (
    <Field label={locked ? t("common.branch") : `${t("common.branch")} *`} htmlFor={id} className={className}>
      <select
        id={id}
        value={value}
        disabled={locked}
        title={locked ? t("common.branchLocked") : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`${selectBase} ${locked ? lockedInput : invalid ? badInput : ""}`}
      >
        {!value && <option value="">{t("common.pickBranch")}</option>}
        {options.map((b) => (
          <option key={b.id} value={b.id}>
            {b.active ? `${b.code} · ${b.name}` : `${b.code} · ${b.name} ${t("common.inactiveBranch")}`}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function GroupField({ id, groups, value, onChange, className = "col-span-2" }: {
  id: string;
  groups: { id: string; name: string }[];
  value: string | null;
  onChange: (v: string | null) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <Field label={t("common.group")} htmlFor={id} className={className}>
      <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={selectBase}>
        <option value="">{t("common.noGroup")}</option>
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** Mã: nhập được khi thêm (chữ hoa), khóa khi sửa. */
export function CodeField({ id, value, onChange, locked, invalid, required = true, placeholder, autoFocus }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  locked: boolean;
  invalid: boolean;
  required?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Field label={!locked && required ? `${t("common.code")} *` : t("common.code")} htmlFor={id}>
      <input
        id={id}
        autoFocus={autoFocus}
        value={value}
        maxLength={50}
        readOnly={locked}
        tabIndex={locked ? -1 : undefined}
        title={locked ? t("common.codeLocked") : undefined}
        placeholder={placeholder}
        onChange={(e) => !locked && onChange(e.target.value.toUpperCase())}
        autoComplete="off"
        spellCheck={false}
        className={`${inputBase} font-semibold tracking-wide ${locked ? lockedInput : invalid ? badInput : ""}`}
      />
    </Field>
  );
}

export function ActiveField({ id, value, onChange, activeLabel, inactiveLabel }: { id: string; value: boolean; onChange: (v: boolean) => void; activeLabel?: string; inactiveLabel?: string }) {
  const { t } = useTranslation();
  return (
    <Field label={t("common.status")} htmlFor={id}>
      <label htmlFor={id} className="flex h-9 min-w-max cursor-pointer items-center gap-2 whitespace-nowrap rounded-md border border-line bg-white px-2.5 text-sm leading-5">
        <input id={id} type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-ink" />
        <span>{value ? (activeLabel ?? t("common.active")) : (inactiveLabel ?? t("common.inactive"))}</span>
      </label>
    </Field>
  );
}

export function TextField({ id, label, value, onChange, max = 255, className = "", type = "text", invalid, inputClass = "" }: {
  id: string;
  label: string;
  value: string | null;
  onChange: (v: string) => void;
  max?: number;
  className?: string;
  type?: "text" | "email" | "tel" | "date";
  invalid?: boolean;
  inputClass?: string;
}) {
  return (
    <Field label={label} htmlFor={id} className={className}>
      <input
        id={id}
        type={type}
        value={value ?? ""}
        maxLength={type === "date" ? undefined : max}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputBase} ${type === "date" ? "tabular-nums" : ""} ${invalid ? badInput : ""} ${inputClass}`}
      />
    </Field>
  );
}

export function AreaField({ id, label, value, onChange, className = "" }: { id: string; label: string; value: string | null; onChange: (v: string) => void; className?: string }) {
  return (
    <Field label={label} htmlFor={id} className={className}>
      <textarea id={id} rows={2} value={value ?? ""} maxLength={500} onChange={(e) => onChange(e.target.value)} className={`${inputBase} h-auto resize-none py-1.5`} />
    </Field>
  );
}

/** Trạng thái gửi form: lỗi từng trường từ server, lỗi chung, đang lưu. */
export function useSubmit() {
  const { t } = useTranslation();
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFields, setServerFields] = useState<Record<string, string>>({});
  const submit = async (valid: boolean, action: () => Promise<void>) => {
    setSubmitted(true);
    setServerError(null);
    if (!valid || saving) return;
    setSaving(true);
    try {
      await action();
    } catch (err) {
      const fields = err instanceof ApiError && err.errors ? err.errors : {};
      setServerFields(fields);
      setServerError(Object.values(fields)[0] ?? errorText(err, t));
    } finally {
      setSaving(false);
    }
  };
  return { submitted, setSubmitted, saving, serverError, serverFields, submit };
}

/** Chuỗi rỗng thành null; bỏ khoảng trắng hai đầu. */
export const clean = (s: string | null | undefined) => (s?.trim() ? s.trim() : null);
