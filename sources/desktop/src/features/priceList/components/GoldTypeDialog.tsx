import { useState } from "react";
import { Coins } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CODE_RE } from "../../../components/ui/CodeGroupDialog";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import { ActiveField, CodeField, TextField, useSubmit } from "../../partners/components/fields";
import { fmtDateTime } from "../../products/lib/catalog";
import type { GoldType, GoldTypeInput } from "../lib/types";

/** "1.000,5" / "999.9" → số; không đọc được → NaN. */
export const parseDecimal = (s: string) => Number(s.trim().replace(/\s/g, "").replace(",", "."));

/** "Thêm / sửa tuổi vàng" (mã, tên, hàm lượng ‰, thứ tự, đang dùng). Đã lưu thì không sửa được mã. */
export default function GoldTypeDialog({ goldType, onSave, onClose }: { goldType: GoldType | null; onSave: (input: GoldTypeInput) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const isNew = goldType === null;
  const [code, setCode] = useState(goldType?.code ?? "");
  const [name, setName] = useState(goldType?.name ?? "");
  const [purity, setPurity] = useState(goldType ? String(goldType.purity).replace(".", ",") : "");
  const [sortOrder, setSortOrder] = useState(goldType ? String(goldType.sortOrder) : "");
  const [active, setActive] = useState(goldType?.active ?? true);
  const { submitted, saving, serverError, submit } = useSubmit();

  const p = parseDecimal(purity);
  const order = sortOrder.trim() ? Number(sortOrder) : null;
  const errors = {
    code: !isNew ? null : !code.trim() ? t("common.codeRequired") : !CODE_RE.test(code.trim()) ? t("common.codeInvalid") : null,
    name: !name.trim() ? t("common.nameRequired") : null,
    purity: !(p > 0 && p <= 1000) ? t("priceList.dialog.purityInvalid") : null,
    sortOrder: order !== null && !(Number.isInteger(order) && order >= 0) ? t("priceList.dialog.orderInvalid") : null,
  };
  const firstError = submitted ? (Object.values(errors).find(Boolean) ?? null) : null;
  const bad = (k: keyof typeof errors) => submitted && !!errors[k];

  const save = () =>
    submit(!Object.values(errors).some(Boolean), () =>
      onSave({ code: isNew ? code.trim().toUpperCase() : goldType.code, name: name.trim(), purity: Math.round(p * 100) / 100, sortOrder: order, active }),
    );

  return (
    <Modal
      title={isNew ? t("priceList.dialog.new") : t("priceList.dialog.edit", { code: goldType.code })}
      subtitle={
        goldType
          ? t("common.dates", {
              created: fmtDateTime(goldType.createdAt),
              createdBy: goldType.createdBy ?? "—",
              updated: fmtDateTime(goldType.updatedAt),
              updatedBy: goldType.updatedBy ?? "—",
            })
          : t("priceList.dialog.hint")
      }
      icon={<Coins size={18} />}
      width={560}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={<DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />}
    >
      <div className="grid grid-cols-4 gap-x-3 gap-y-2.5 px-5 py-4">
        <CodeField id="gt-code" autoFocus={isNew} value={code} onChange={setCode} locked={!isNew} invalid={bad("code")} placeholder={isNew ? "18K" : undefined} />
        <TextField id="gt-name" label={`${t("common.name")} *`} value={name} onChange={setName} className="col-span-3" invalid={bad("name")} inputClass="font-medium" />
        <TextField id="gt-purity" label={`${t("priceList.col.purity")} *`} value={purity} onChange={setPurity} max={8} invalid={bad("purity")} inputClass="text-right tabular-nums" />
        <TextField id="gt-order" label={t("priceList.col.order")} value={sortOrder} onChange={setSortOrder} max={6} invalid={bad("sortOrder")} inputClass="text-right tabular-nums" />
        <div className="col-span-2">
          <ActiveField id="gt-active" value={active} onChange={setActive} activeLabel={t("priceList.inUse")} inactiveLabel={t("priceList.notInUse")} />
        </div>
      </div>
    </Modal>
  );
}
