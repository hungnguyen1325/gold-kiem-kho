import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, Loader2, Warehouse as WarehouseIcon, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import FormSection from "../../../components/ui/FormSection";
import { ApiError } from "../../../libs/api";
import { errorText } from "../../branches/lib/errors";
import type { Branch } from "../../branches/lib/types";
import { fmtDateTime } from "../../products/lib/catalog";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import type { Warehouse, WarehouseGroup, WarehouseInput } from "../lib/types";

interface WarehouseDialogProps {
  branches: Branch[];
  groups: WarehouseGroup[];
  /** null = thêm mới. */
  warehouse: Warehouse | null;
  /** Chi nhánh (đang chọn trên header) / nhóm (đang chọn trên cây) gợi ý khi thêm mới. */
  defaultBranchId: string | null;
  defaultGroupId: string | null;
  /** Gọi API; lỗi thì ném ra để form hiện thông báo. */
  onSave: (input: WarehouseInput) => Promise<void>;
  onClose: () => void;
}

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

type FieldKey = "branchId" | "code" | "name";

/** "Thêm / sửa kho". Đã lưu thì không đổi được chi nhánh và mã (giống kiểm tra phía server). */
export default function WarehouseDialog({ branches, groups, warehouse, defaultBranchId, defaultGroupId, onSave, onClose }: WarehouseDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const isNew = warehouse === null;
  const [f, setF] = useState<WarehouseInput>(() =>
    warehouse
      ? {
          branchId: warehouse.branchId,
          groupId: warehouse.groupId,
          code: warehouse.code,
          name: warehouse.name,
          address: warehouse.address,
          description: warehouse.description,
          active: warehouse.active,
        }
      : { branchId: defaultBranchId ?? "", groupId: defaultGroupId, code: "", name: "", address: null, description: null, active: true },
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFields, setServerFields] = useState<Record<string, string>>({});
  const set = <K extends keyof WarehouseInput>(k: K, v: WarehouseInput[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setServerFields((s) => {
      if (!(k in s)) return s;
      const n = { ...s };
      delete n[k];
      return n;
    });
  };

  const errors: Record<FieldKey, string | null> = {
    branchId: !f.branchId ? t("warehouses.dialog.branchRequired") : (serverFields.branchId ?? null),
    code: !isNew
      ? (serverFields.code ?? null)
      : !f.code.trim()
        ? t("warehouses.dialog.codeRequired")
        : !CODE_RE.test(f.code.trim())
          ? t("warehouses.dialog.codeInvalid")
          : (serverFields.code ?? null),
    name: !f.name.trim() ? t("warehouses.dialog.nameRequired") : (serverFields.name ?? null),
  };
  const hasError = Object.values(errors).some(Boolean);
  // Chi nhánh ngừng hoạt động không nhận kho mới, nhưng vẫn hiện tên khi sửa kho của nó.
  const branchOptions = branches.filter((b) => b.active || b.id === f.branchId);

  const save = async () => {
    setSubmitted(true);
    setServerError(null);
    if (hasError || saving) return;
    const clean = (s: string | null) => (s?.trim() ? s.trim() : null);
    setSaving(true);
    try {
      await onSave({
        ...f,
        code: isNew ? f.code.trim().toUpperCase() : warehouse.code,
        branchId: isNew ? f.branchId : warehouse.branchId,
        name: f.name.trim(),
        address: clean(f.address),
        description: clean(f.description),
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
  const lockedInput = "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!";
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
            <WarehouseIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="font-semibold text-ink">
              {isNew ? t("warehouses.dialog.new") : t("warehouses.dialog.edit", { code: warehouse.code })}
            </h2>
            {!isNew && (
              <p className="truncate text-xs text-stone-400">
                {t("warehouses.dialog.dates", {
                  created: fmtDateTime(warehouse.createdAt),
                  createdBy: warehouse.createdBy ?? "—",
                  updated: fmtDateTime(warehouse.updatedAt),
                  updatedBy: warehouse.updatedBy ?? "—",
                })}
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} aria-label={t("warehouses.cancel")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <FormSection title={t("warehouses.dialog.info")}>
            <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
              <Field label={isNew ? `${t("warehouses.col.branch")} *` : t("warehouses.col.branch")} htmlFor={`${id}-branch`} className="col-span-2">
                <select
                  id={`${id}-branch`}
                  value={f.branchId}
                  disabled={!isNew}
                  title={isNew ? undefined : t("warehouses.dialog.branchLocked")}
                  onChange={(e) => set("branchId", e.target.value)}
                  className={`${selectBase} ${isNew ? err("branchId") : lockedInput}`}
                >
                  {!f.branchId && <option value="">{t("warehouses.dialog.pickBranch")}</option>}
                  {branchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.active ? `${b.code} · ${b.name}` : `${b.code} · ${b.name} ${t("warehouses.dialog.inactiveBranch")}`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("warehouses.col.group")} htmlFor={`${id}-group`} className="col-span-2">
                <select id={`${id}-group`} value={f.groupId ?? ""} onChange={(e) => set("groupId", e.target.value || null)} className={selectBase}>
                  <option value="">{t("warehouses.noGroup")}</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={isNew ? `${t("warehouses.col.code")} *` : t("warehouses.col.code")} htmlFor={`${id}-code`}>
                <input
                  id={`${id}-code`}
                  autoFocus={isNew}
                  value={f.code}
                  maxLength={50}
                  readOnly={!isNew}
                  tabIndex={isNew ? undefined : -1}
                  title={isNew ? undefined : t("warehouses.dialog.codeLocked")}
                  onChange={(e) => isNew && set("code", e.target.value.toUpperCase())}
                  autoComplete="off"
                  spellCheck={false}
                  className={`${inputBase} font-semibold tracking-wide ${isNew ? err("code") : lockedInput}`}
                />
              </Field>
              <Field label={`${t("warehouses.col.name")} *`} htmlFor={`${id}-name`} className="col-span-2">
                <input
                  id={`${id}-name`}
                  autoFocus={!isNew}
                  value={f.name}
                  maxLength={255}
                  onChange={(e) => set("name", e.target.value)}
                  className={`${inputBase} font-medium ${err("name")}`}
                />
              </Field>
              <Field label={t("warehouses.col.status")} htmlFor={`${id}-active`}>
                <label htmlFor={`${id}-active`} className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-line bg-white px-2.5 text-sm">
                  <input
                    id={`${id}-active`}
                    type="checkbox"
                    checked={f.active}
                    onChange={(e) => set("active", e.target.checked)}
                    className="size-4 accent-ink"
                  />
                  {f.active ? t("warehouses.status.active") : t("warehouses.status.inactive")}
                </label>
              </Field>
            </div>
          </FormSection>

          <FormSection title={t("warehouses.dialog.more")}>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <Field label={t("warehouses.col.address")} htmlFor={`${id}-address`}>
                <textarea
                  id={`${id}-address`}
                  rows={2}
                  value={f.address ?? ""}
                  maxLength={500}
                  onChange={(e) => set("address", e.target.value)}
                  className={`${inputBase} h-auto resize-none py-1.5`}
                />
              </Field>
              <Field label={t("warehouses.col.description")} htmlFor={`${id}-description`}>
                <textarea
                  id={`${id}-description`}
                  rows={2}
                  value={f.description ?? ""}
                  maxLength={500}
                  onChange={(e) => set("description", e.target.value)}
                  className={`${inputBase} h-auto resize-none py-1.5`}
                />
              </Field>
            </div>
          </FormSection>
        </div>

        <DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />
      </form>
    </div>,
    document.body,
  );
}

/** Chân form: thông báo lỗi (hoặc gợi ý trường bắt buộc), Bỏ qua, Lưu. Dùng chung cho form kho và nhóm kho. */
export function DialogFooter({ error, saving, onClose }: { error: string | null; saving: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center gap-3 border-t border-line bg-ivory/50 px-5 py-3">
      <div className="min-w-0 flex-1 text-xs">
        {error ? (
          <p className="flex items-center gap-2 text-red-600">
            <CircleAlert size={15} className="shrink-0" />
            <span className="truncate">{error}</span>
          </p>
        ) : (
          <p className="text-stone-500">{t("warehouses.dialog.required")}</p>
        )}
      </div>
      <button type="button" onClick={onClose} className="flex h-9 items-center rounded-md px-3.5 text-sm text-stone-600 hover:bg-white">
        {t("warehouses.cancel")}
      </button>
      <button
        type="submit"
        disabled={saving}
        className="flex h-9 items-center gap-2 rounded-md bg-gold px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] hover:bg-[#ecbd5a] active:translate-y-px disabled:opacity-60"
      >
        {saving && <Loader2 size={15} className="animate-spin" />}
        {t("warehouses.save")}
      </button>
    </div>
  );
}
