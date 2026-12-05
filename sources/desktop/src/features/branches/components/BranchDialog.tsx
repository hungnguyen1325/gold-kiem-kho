import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, Loader2, Star, Store, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormSection from "../../../components/ui/FormSection";
import { ApiError } from "../../../libs/api";
import { fmtDateTime } from "../../products/lib/catalog";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import { errorText } from "../lib/errors";
import { flattenTree } from "../lib/tree";
import type { Branch, BranchGroup, BranchInput } from "../lib/types";

interface BranchDialogProps {
  groups: BranchGroup[];
  /** null = thêm mới. */
  branch: Branch | null;
  /** Nhóm mặc định khi thêm mới (nhóm đang chọn trên cây). */
  defaultGroupId: string | null;
  /** Gọi API; lỗi thì ném ra để form hiện thông báo. */
  onSave: (input: BranchInput) => Promise<void>;
  onClose: () => void;
}

const CODE_RE = /^[A-Za-z0-9_.-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldKey = "code" | "name" | "email" | "phone";

/** "Thêm / sửa chi nhánh". Mã chỉ gồm chữ không dấu, số và _ . - (giống kiểm tra phía server); đã lưu thì không sửa được mã. */
export default function BranchDialog({ groups, branch, defaultGroupId, onSave, onClose }: BranchDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const isNew = branch === null;
  const [f, setF] = useState<BranchInput>(() =>
    branch
      ? {
          groupId: branch.groupId,
          code: branch.code,
          name: branch.name,
          phone: branch.phone,
          email: branch.email,
          address: branch.address,
          taxCode: branch.taxCode,
          active: branch.active,
        }
      : { groupId: defaultGroupId, code: "", name: "", phone: null, email: null, address: null, taxCode: null, active: true },
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFields, setServerFields] = useState<Record<string, string>>({});
  const set = <K extends keyof BranchInput>(k: K, v: BranchInput[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setServerFields((s) => {
      if (!(k in s)) return s;
      const n = { ...s };
      delete n[k];
      return n;
    });
  };

  const errors: Record<FieldKey, string | null> = {
    code: !isNew ? (serverFields.code ?? null) : !f.code.trim() ? t("branches.dialog.codeRequired") : !CODE_RE.test(f.code.trim()) ? t("branches.dialog.codeInvalid") : (serverFields.code ?? null),
    name: !f.name.trim() ? t("branches.dialog.nameRequired") : (serverFields.name ?? null),
    email: f.email?.trim() && !EMAIL_RE.test(f.email.trim()) ? t("branches.dialog.emailInvalid") : (serverFields.email ?? null),
    phone: serverFields.phone ?? null,
  };
  const hasError = Object.values(errors).some(Boolean);
  const options = flattenTree(groups);

  const save = async () => {
    setSubmitted(true);
    setServerError(null);
    if (hasError || saving) return;
    const clean = (s: string | null) => (s?.trim() ? s.trim() : null);
    setSaving(true);
    try {
      await onSave({
        ...f,
        code: isNew ? f.code.trim().toUpperCase() : branch.code,
        name: f.name.trim(),
        phone: clean(f.phone),
        email: clean(f.email),
        address: clean(f.address),
        taxCode: clean(f.taxCode),
      });
    } catch (err) {
      if (err instanceof ApiError && err.errors) setServerFields(err.errors);
      setServerError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const err = (k: FieldKey) => (submitted && errors[k] ? "border-red-400! bg-red-50! focus:ring-red-200!" : "");
  const firstError = submitted ? Object.values(errors).find(Boolean) : null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="animate-popover-in flex max-h-full w-[min(720px,100%)] flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-[0_30px_80px_-24px_rgb(19_41_75/0.6)]"
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-ink text-gold">
            <Store size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="font-semibold text-ink">
              {isNew ? t("branches.dialog.new") : t("branches.dialog.edit", { code: branch.code })}
            </h2>
            {!isNew && (
              <p className="truncate text-xs text-stone-400">
                {t("branches.dialog.dates", {
                  created: fmtDateTime(branch.createdAt),
                  createdBy: branch.createdBy ?? "—",
                  updated: fmtDateTime(branch.updatedAt),
                  updatedBy: branch.updatedBy ?? "—",
                })}
              </p>
            )}
          </div>
          {!isNew && branch.main && (
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold-deep">
              <Star size={12} className="fill-gold" />
              {t("branches.main")}
            </span>
          )}
          <button type="button" onClick={onClose} aria-label={t("branches.cancel")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <FormSection title={t("branches.dialog.info")}>
            <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
              <Field label={isNew ? `${t("branches.col.code")} *` : t("branches.col.code")} htmlFor={`${id}-code`}>
                <input
                  id={`${id}-code`}
                  autoFocus={isNew}
                  value={f.code}
                  maxLength={50}
                  readOnly={!isNew}
                  tabIndex={isNew ? undefined : -1}
                  title={isNew ? undefined : t("branches.dialog.codeLocked")}
                  onChange={(e) => isNew && set("code", e.target.value.toUpperCase())}
                  autoComplete="off"
                  spellCheck={false}
                  className={`${inputBase} font-semibold tracking-wide ${isNew ? err("code") : "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!"}`}
                />
              </Field>
              <Field label={`${t("branches.col.name")} *`} htmlFor={`${id}-name`} className="col-span-3">
                <input
                  id={`${id}-name`}
                  autoFocus={!isNew}
                  value={f.name}
                  maxLength={255}
                  onChange={(e) => set("name", e.target.value)}
                  className={`${inputBase} font-medium ${err("name")}`}
                />
              </Field>
              <Field label={t("branches.col.group")} htmlFor={`${id}-group`} className="col-span-2">
                <select id={`${id}-group`} value={f.groupId ?? ""} onChange={(e) => set("groupId", e.target.value || null)} className={selectBase}>
                  <option value="">{t("branches.noGroup")}</option>
                  {options.map(({ group, depth }) => (
                    <option key={group.id} value={group.id}>
                      {`${"   ".repeat(depth)}${group.name}`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("branches.col.taxCode")} htmlFor={`${id}-tax`}>
                <input id={`${id}-tax`} value={f.taxCode ?? ""} maxLength={20} onChange={(e) => set("taxCode", e.target.value)} autoComplete="off" className={`${inputBase} tabular-nums`} />
              </Field>
              <Field label={t("branches.col.status")} htmlFor={`${id}-active`}>
                <label
                  htmlFor={`${id}-active`}
                  title={!isNew && branch.main ? t("branches.dialog.mainActive") : undefined}
                  className={`flex h-9 items-center gap-2 rounded-md border border-line bg-white px-2.5 text-sm ${!isNew && branch.main ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                >
                  <input
                    id={`${id}-active`}
                    type="checkbox"
                    checked={f.active}
                    disabled={!isNew && branch.main}
                    onChange={(e) => set("active", e.target.checked)}
                    className="size-4 accent-ink"
                  />
                  {f.active ? t("branches.status.active") : t("branches.status.inactive")}
                </label>
              </Field>
            </div>
          </FormSection>

          <FormSection title={t("branches.dialog.contact")}>
            <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
              <Field label={t("branches.col.phone")} htmlFor={`${id}-phone`}>
                <input id={`${id}-phone`} type="tel" value={f.phone ?? ""} maxLength={20} onChange={(e) => set("phone", e.target.value)} className={`${inputBase} tabular-nums ${err("phone")}`} />
              </Field>
              <Field label={t("branches.col.email")} htmlFor={`${id}-email`} className="col-span-3">
                <input id={`${id}-email`} type="email" value={f.email ?? ""} maxLength={255} onChange={(e) => set("email", e.target.value)} className={`${inputBase} ${err("email")}`} />
              </Field>
              <Field label={t("branches.col.address")} htmlFor={`${id}-address`} className="col-span-4">
                <textarea
                  id={`${id}-address`}
                  rows={2}
                  value={f.address ?? ""}
                  maxLength={500}
                  onChange={(e) => set("address", e.target.value)}
                  className={`${inputBase} h-auto resize-none py-1.5`}
                />
              </Field>
            </div>
          </FormSection>
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-line bg-ivory/50 px-5 py-3">
          <div className="min-w-0 flex-1 text-xs">
            {serverError || firstError ? (
              <p className="flex items-center gap-2 text-red-600">
                <CircleAlert size={15} className="shrink-0" />
                <span className="truncate">{firstError ?? serverError}</span>
              </p>
            ) : (
              <p className="text-stone-500">{t("branches.dialog.required")}</p>
            )}
          </div>
          <button type="button" onClick={onClose} className="flex h-9 items-center rounded-md px-3.5 text-sm text-stone-600 hover:bg-white">
            {t("branches.cancel")}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex h-9 items-center gap-2 rounded-md bg-gold px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] hover:bg-[#ecbd5a] active:translate-y-px disabled:opacity-60"
          >
            {saving && <Loader2 size={15} className="animate-spin" />}
            {t("branches.save")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
