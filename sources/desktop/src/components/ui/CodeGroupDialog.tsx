import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "../../features/branches/lib/errors";
import { Field, inputBase } from "../../features/sales/components/ui";
import { ApiError } from "../../libs/api";
import DialogFooter from "./DialogFooter";
import Modal from "./Modal";
import { Folder } from "./TreeParts";

export interface CodeGroup {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface CodeGroupInput {
  code: string;
  name: string;
  description: string | null;
}

export const CODE_RE = /^[A-Za-z0-9_.-]+$/;

interface CodeGroupDialogProps {
  /** null = thêm mới. */
  group: CodeGroup | null;
  /** Tiêu đề khi thêm / khi sửa (đã điền mã). */
  newTitle: string;
  editTitle: string;
  onSave: (input: CodeGroupInput) => Promise<void>;
  onClose: () => void;
}

/** "Thêm / sửa nhóm" (mã, tên, mô tả), nhóm dùng chung cho mọi chi nhánh. Đã lưu thì không sửa được mã. */
export default function CodeGroupDialog({ group, newTitle, editTitle, onSave, onClose }: CodeGroupDialogProps) {
  const { t } = useTranslation();
  const isNew = group === null;
  const [code, setCode] = useState(group?.code ?? "");
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const errors = {
    code: !isNew ? null : !code.trim() ? t("common.codeRequired") : !CODE_RE.test(code.trim()) ? t("common.codeInvalid") : null,
    name: !name.trim() ? t("common.nameRequired") : null,
  };
  const firstError = submitted ? (errors.code ?? errors.name) : null;

  const save = async () => {
    setSubmitted(true);
    setServerError(null);
    if (errors.code || errors.name || saving) return;
    setSaving(true);
    try {
      await onSave({ code: isNew ? code.trim().toUpperCase() : group.code, name: name.trim(), description: description.trim() || null });
    } catch (err) {
      setServerError(err instanceof ApiError && err.errors ? Object.values(err.errors)[0] : errorText(err, t));
    } finally {
      setSaving(false);
    }
  };
  const bad = (e: string | null) => (submitted && e ? "border-red-400! bg-red-50! focus:ring-red-200!" : "");

  return (
    <Modal
      title={isNew ? newTitle : editTitle}
      subtitle={t("common.shared")}
      icon={<Folder open={false} active />}
      width={520}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={<DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />}
    >
      <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 px-5 py-4">
        <Field label={isNew ? `${t("common.code")} *` : t("common.code")} htmlFor="group-code">
          <input
            id="group-code"
            autoFocus={isNew}
            value={code}
            maxLength={50}
            readOnly={!isNew}
            tabIndex={isNew ? undefined : -1}
            title={isNew ? undefined : t("common.codeLocked")}
            onChange={(e) => isNew && setCode(e.target.value.toUpperCase())}
            autoComplete="off"
            spellCheck={false}
            className={`${inputBase} font-semibold tracking-wide ${isNew ? bad(errors.code) : "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!"}`}
          />
        </Field>
        <Field label={`${t("common.name")} *`} htmlFor="group-name" className="col-span-2">
          <input id="group-name" autoFocus={!isNew} value={name} maxLength={255} onChange={(e) => setName(e.target.value)} className={`${inputBase} font-medium ${bad(errors.name)}`} />
        </Field>
        <Field label={t("common.description")} htmlFor="group-description" className="col-span-3">
          <textarea
            id="group-description"
            rows={2}
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
            className={`${inputBase} h-auto resize-none py-1.5`}
          />
        </Field>
      </div>
    </Modal>
  );
}
