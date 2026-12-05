import { useId, useState } from "react";
import { X } from "lucide-react";
import DialogWindow from "../../../components/win/DialogWindow";
import { useTranslation } from "react-i18next";
import { Folder } from "../../../components/ui/TreeParts";
import { ApiError } from "../../../libs/api";
import { errorText } from "../../branches/lib/errors";
import { Field, inputBase } from "../../sales/components/ui";
import type { WarehouseGroup, WarehouseGroupInput } from "../lib/types";
import { DialogFooter } from "./WarehouseDialog";

interface WarehouseGroupDialogProps {
  /** null = thêm mới. */
  group: WarehouseGroup | null;
  onSave: (input: WarehouseGroupInput) => Promise<void>;
  onClose: () => void;
}

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

type FieldKey = "code" | "name";

/** "Thêm / sửa nhóm kho" (vd. Quầy vàng, Kho két), dùng chung cho mọi chi nhánh. Đã lưu thì không sửa được mã. */
export default function WarehouseGroupDialog({ group, onSave, onClose }: WarehouseGroupDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const isNew = group === null;
  const [code, setCode] = useState(group?.code ?? "");
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFields, setServerFields] = useState<Record<string, string>>({});

  const errors: Record<FieldKey, string | null> = {
    code: !isNew
      ? (serverFields.code ?? null)
      : !code.trim()
        ? t("warehouses.groups.dialog.codeRequired")
        : !CODE_RE.test(code.trim())
          ? t("warehouses.dialog.codeInvalid")
          : (serverFields.code ?? null),
    name: !name.trim() ? t("warehouses.groups.dialog.nameRequired") : (serverFields.name ?? null),
  };
  const hasError = Object.values(errors).some(Boolean);
  const firstError = submitted ? Object.values(errors).find(Boolean) : null;

  const save = async () => {
    setSubmitted(true);
    setServerError(null);
    if (hasError || saving) return;
    setSaving(true);
    try {
      await onSave({
        code: isNew ? code.trim().toUpperCase() : group.code,
        name: name.trim(),
        description: description.trim() || null,
      });
    } catch (err) {
      if (err instanceof ApiError && err.errors) setServerFields(err.errors);
      setServerError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  const err = (k: FieldKey) => (submitted && errors[k] ? "border-red-400! bg-red-50! focus:ring-red-200!" : "");

  return (
    <DialogWindow title={isNew ? t("warehouses.groups.dialog.new") : t("warehouses.groups.dialog.edit", { code: group.code })} width={520} onClose={onClose}>
      {({ className, style, windowed }) => (
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        style={style}
        className={className}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-ivory">
            <Folder open={false} active />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${id}-title`} className="font-semibold text-ink">
              {isNew ? t("warehouses.groups.dialog.new") : t("warehouses.groups.dialog.edit", { code: group.code })}
            </h2>
            <p className="truncate text-xs text-stone-400">{t("warehouses.groups.dialog.shared")}</p>
          </div>
          {!windowed && (
            <button type="button" onClick={onClose} aria-label={t("warehouses.cancel")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
              <X size={18} />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 px-5 py-4">
          <Field label={isNew ? `${t("warehouses.groups.col.code")} *` : t("warehouses.groups.col.code")} htmlFor={`${id}-code`}>
            <input
              id={`${id}-code`}
              autoFocus={isNew}
              value={code}
              maxLength={50}
              readOnly={!isNew}
              tabIndex={isNew ? undefined : -1}
              title={isNew ? undefined : t("warehouses.groups.dialog.codeLocked")}
              onChange={(e) => {
                if (!isNew) return;
                setCode(e.target.value.toUpperCase());
                setServerFields(({ code: _, ...rest }) => rest);
              }}
              autoComplete="off"
              spellCheck={false}
              className={`${inputBase} font-semibold tracking-wide ${isNew ? err("code") : "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!"}`}
            />
          </Field>
          <Field label={`${t("warehouses.groups.col.name")} *`} htmlFor={`${id}-name`} className="col-span-2">
            <input
              id={`${id}-name`}
              autoFocus={!isNew}
              value={name}
              maxLength={255}
              onChange={(e) => {
                setName(e.target.value);
                setServerFields(({ name: _, ...rest }) => rest);
              }}
              className={`${inputBase} font-medium ${err("name")}`}
            />
          </Field>
          <Field label={t("warehouses.groups.col.description")} htmlFor={`${id}-description`} className="col-span-3">
            <textarea
              id={`${id}-description`}
              rows={2}
              value={description}
              maxLength={500}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputBase} h-auto resize-none py-1.5`}
            />
          </Field>
        </div>

        <DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />
      </form>
      )}
    </DialogWindow>
  );
}
