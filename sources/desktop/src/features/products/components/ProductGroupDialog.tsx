import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CODE_RE } from "../../../components/ui/CodeGroupDialog";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import { Folder } from "../../../components/ui/TreeParts";
import { AreaField, clean, CodeField, TextField, useSubmit } from "../../partners/components/fields";
import type { GoldType } from "../../priceList/lib/types";
import { Field, selectBase } from "../../sales/components/ui";
import { flatTree, subtree } from "../lib/catalog";
import type { PricingMethod, ProductGroup, ProductGroupInput } from "../lib/types";

const METHODS: PricingMethod[] = ["GOLD_WEIGHT", "TOTAL_WEIGHT", "FIXED_PRICE"];

interface ProductGroupDialogProps {
  groups: ProductGroup[];
  /** Nhóm đã có hàng hóa: không chọn làm nhóm cha được. */
  withProducts: Set<string>;
  goldTypes: GoldType[];
  /** null = thêm mới. */
  group: ProductGroup | null;
  /** Nhóm cha gợi ý khi thêm (nhóm đang chọn trên cây). */
  defaultParentId: string | null;
  onSave: (input: ProductGroupInput) => Promise<void>;
  onClose: () => void;
}

/** "Thêm / sửa nhóm hàng": nhóm cha, mã (khóa khi sửa), tên, đầu mã hàng, cách tính giá, tuổi vàng mặc định. */
export default function ProductGroupDialog({ groups, withProducts, goldTypes, group, defaultParentId, onSave, onClose }: ProductGroupDialogProps) {
  const { t } = useTranslation();
  const isNew = group === null;
  const [f, setF] = useState<ProductGroupInput>(() =>
    group
      ? { ...group }
      : { parentId: defaultParentId && !withProducts.has(defaultParentId) ? defaultParentId : null, code: "", name: "", productCodePrefix: null, pricingMethod: "GOLD_WEIGHT", defaultGoldTypeId: null, description: null },
  );
  const set = <K extends keyof ProductGroupInput>(k: K, v: ProductGroupInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const { submitted, saving, serverError, submit } = useSubmit();

  // Không chọn được chính nó hoặc nhóm con của nó làm nhóm cha.
  const banned = group ? subtree(groups, group.id) : new Set<string>();
  // Bỏ chính nó, các nhóm con của nó và các nhóm đã có hàng (trừ nhóm cha hiện tại khi sửa).
  const parents = flatTree(groups).filter((x) => !banned.has(x.group.id) && (!withProducts.has(x.group.id) || x.group.id === group?.parentId));
  const types = goldTypes.filter((g) => g.active || g.id === f.defaultGoldTypeId);

  const errors = {
    code: !isNew ? null : !f.code.trim() ? t("common.codeRequired") : !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : null,
    name: !f.name.trim() ? t("common.nameRequired") : null,
    prefix: f.productCodePrefix && !CODE_RE.test(f.productCodePrefix.trim()) ? t("products.groupDialog.prefixInvalid") : null,
  };
  const firstError = submitted ? (Object.values(errors).find(Boolean) ?? null) : null;
  const bad = (k: keyof typeof errors) => submitted && !!errors[k];

  const save = () =>
    submit(!Object.values(errors).some(Boolean), () =>
      onSave({
        ...f,
        code: isNew ? f.code.trim().toUpperCase() : group.code,
        name: f.name.trim(),
        productCodePrefix: clean(f.productCodePrefix)?.toUpperCase() ?? null,
        description: clean(f.description),
      }),
    );

  return (
    <Modal
      title={isNew ? t("products.groupDialog.new") : t("products.groupDialog.edit", { code: group.code })}
      subtitle={t("common.shared")}
      icon={<Folder open={false} active />}
      width={640}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={<DialogFooter error={firstError ?? serverError} saving={saving} onClose={onClose} />}
    >
      <div className="grid grid-cols-4 gap-x-3 gap-y-2.5 px-5 py-4">
        <Field label={t("products.groupDialog.parent")} htmlFor="pg-parent" className="col-span-4">
          <select id="pg-parent" value={f.parentId ?? ""} onChange={(e) => set("parentId", e.target.value || null)} className={selectBase}>
            <option value="">{t("products.groupDialog.root")}</option>
            {parents.map(({ group: g, depth }) => (
              <option key={g.id} value={g.id}>
                {`${"\u00a0\u00a0\u00a0".repeat(depth)}${g.name}`}
              </option>
            ))}
          </select>
        </Field>
        <CodeField id="pg-code" autoFocus={isNew} value={f.code} onChange={(v) => set("code", v)} locked={!isNew} invalid={bad("code")} />
        <TextField id="pg-name" label={`${t("common.name")} *`} value={f.name} onChange={(v) => set("name", v)} className="col-span-3" invalid={bad("name")} inputClass="font-medium" />
        <TextField
          id="pg-prefix"
          label={t("products.groupDialog.prefix")}
          value={f.productCodePrefix}
          max={20}
          onChange={(v) => set("productCodePrefix", v.toUpperCase())}
          invalid={bad("prefix")}
          inputClass="font-semibold tracking-wide"
        />
        <Field label={t("products.groupDialog.method")} htmlFor="pg-method" className="col-span-2">
          <select id="pg-method" value={f.pricingMethod} onChange={(e) => set("pricingMethod", e.target.value as PricingMethod)} className={selectBase}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`products.method.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("products.groupDialog.goldType")} htmlFor="pg-gold">
          <select id="pg-gold" value={f.defaultGoldTypeId ?? ""} onChange={(e) => set("defaultGoldTypeId", e.target.value || null)} className={selectBase}>
            <option value="">—</option>
            {types.map((g) => (
              <option key={g.id} value={g.id}>
                {g.code} · {g.name}
              </option>
            ))}
          </select>
        </Field>
        <AreaField id="pg-desc" label={t("common.description")} value={f.description} onChange={(v) => set("description", v)} className="col-span-4" />
      </div>
    </Modal>
  );
}
