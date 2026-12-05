import { useState, type ReactNode } from "react";
import { Gem } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import type { Branch } from "../../branches/lib/types";
import { BranchField, clean, useSubmit } from "../../partners/components/fields";
import type { Supplier } from "../../partners/lib/types";
import type { GoldType } from "../../priceList/lib/types";
import NumberInput from "../../sales/components/NumberInput";
import { Field, inputBase, selectBase } from "../../sales/components/ui";
import { fmtExact, fmtWeight } from "../../sales/lib/format";
import { autoCodeHead, flatTree, fmtDateTime, groupPath, inherited } from "../lib/catalog";
import type { Product, ProductGroup, ProductInput, Unit } from "../lib/types";
import { STATUS } from "./ProductTable";

interface ProductDialogProps {
  branches: Branch[];
  groups: ProductGroup[];
  goldTypes: GoldType[];
  units: Unit[];
  suppliers: Supplier[];
  /** Hàng đã tải (để gợi ý mã kế tiếp và báo trùng mã sớm). */
  products: Product[];
  /** null = thêm mới. */
  product: Product | null;
  defaultBranchId: string | null;
  defaultGroupId: string | null;
  /** Gọi API; lỗi thì ném ra để form hiện thông báo. `more`: giữ form mở cho món tiếp theo ("Lưu & thêm tiếp"). */
  onSave: (input: ProductInput, more: boolean) => Promise<void>;
  onClose: () => void;
}

const CODE_RE = /^[A-Za-z0-9_.-]+$/;

/** Nhãn trạng thái: API trả DRAFT/IN_STOCK/SOLD, khóa dịch dùng chữ thường. */
const STATUS_LABEL = {
  DRAFT: "products.status.draft",
  IN_STOCK: "products.status.stock",
  SOLD: "products.status.sold",
  ISSUED: "products.status.issued",
} as const;

/** Form nhập: trọng lượng vàng + đá (tổng = vàng + đá gửi lên server). */
type Draft = Omit<ProductInput, "totalWeight"> & { goldWeight: number };

/** "Thêm / sửa hàng hóa". Đã lưu thì không đổi chi nhánh và mã. */
export default function ProductDialog({ branches, groups, goldTypes, units, suppliers, products, product, defaultBranchId, defaultGroupId, onSave, onClose }: ProductDialogProps) {
  const { t } = useTranslation();
  const isNew = product === null;
  const activeTypes = goldTypes.filter((g) => g.active);
  const activeUnits = units.filter((u) => u.active);

  const typeFor = (groupId: string) => {
    const preferred = groupId ? inherited(groups, groupId, "defaultGoldTypeId") : null;
    return activeTypes.find((g) => g.id === preferred)?.id ?? activeTypes[0]?.id ?? "";
  };
  const blank = (groupId: string, branchId: string, keep?: Draft): Draft => ({
    branchId,
    groupId,
    goldTypeId: keep?.goldTypeId ?? typeFor(groupId),
    unitId: keep?.unitId ?? activeUnits[0]?.id ?? "",
    supplierId: keep?.supplierId ?? null,
    // Bỏ trống: server tự tạo mã 10 ký tự (chữ đầu tên nhóm + năm tháng + ngẫu nhiên) và mã vạch 5 ký tự.
    code: "",
    subCode: null,
    barcode: "",
    name: "",
    vatName: null,
    goldWeight: 0,
    stoneWeight: 0,
    laborFee: keep?.laborFee ?? 0,
    stoneFee: 0,
    sellPrice: null,
    purchasePrice: 0,
    costLaborFee: 0,
    costStoneFee: 0,
    capitalCost: 0,
    note: null,
  });

  const [f, setF] = useState<Draft>(() =>
    product ? { ...product, subCode: product.subCode ?? null } : blank(defaultGroupId ?? groups[0]?.id ?? "", defaultBranchId ?? ""),
  );
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setF((x) => ({ ...x, [k]: v }));
  const { submitted, setSubmitted, saving, serverError, submit } = useSubmit();
  const [more, setMore] = useState(false);

  const dup = isNew ? products.find((p) => p.branchId === f.branchId && p.code.toLowerCase() === f.code.trim().toLowerCase()) : undefined;
  const errors = {
    branchId: !f.branchId ? t("common.branchRequired") : null,
    groupId: !f.groupId ? t("products.dialog.groupRequired") : null,
    code: !isNew || !f.code.trim() ? null : !CODE_RE.test(f.code.trim()) ? t("common.codeInvalid") : dup ? t("products.dialog.dup", { code: dup.code, name: dup.name }) : null,
    name: !f.name.trim() ? t("products.dialog.nameRequired") : null,
    goldTypeId: !f.goldTypeId ? t("products.dialog.goldTypeRequired") : null,
    unitId: !f.unitId ? t("products.dialog.unitRequired") : null,
    goldWeight: f.goldWeight <= 0 ? t("products.dialog.weightRequired") : null,
  };
  const firstError = submitted ? (Object.values(errors).find(Boolean) ?? null) : null;
  const bad = (k: keyof typeof errors) => (submitted && errors[k] ? "border-red-400! bg-red-50! focus:ring-red-200!" : "");

  const branchSuppliers = suppliers.filter((s) => s.branchId === f.branchId && (s.active || s.id === f.supplierId));
  const typeOptions = goldTypes.filter((g) => g.active || g.id === f.goldTypeId);
  const unitOptions = units.filter((u) => u.active || u.id === f.unitId);
  const total = Math.round((f.goldWeight + f.stoneWeight) * 10000) / 10000;

  const save = (again: boolean) => {
    setMore(again);
    return submit(!Object.values(errors).some(Boolean), async () => {
      const code = isNew ? f.code.trim().toUpperCase() : product.code; // rỗng = server tự tạo
      const { goldWeight: _, ...rest } = f;
      await onSave(
        {
          ...rest,
          branchId: isNew ? f.branchId : product.branchId,
          code,
          subCode: clean(f.subCode)?.toUpperCase() ?? null,
          barcode: f.barcode.trim(),
          name: f.name.trim(),
          vatName: clean(f.vatName),
          note: clean(f.note),
          totalWeight: total,
        },
        again,
      );
      if (again) {
        // Cùng nhóm, tuổi vàng, đơn vị, nhà cung cấp, tiền công: chỉ đổi món.
        setF(blank(f.groupId, f.branchId, f));
        setSubmitted(false);
      }
    });
  };

  return (
    <Modal
      title={isNew ? t("products.dialog.new") : t("products.dialog.edit", { code: product.code })}
      subtitle={
        <>
          <span className="text-stone-500">{f.groupId ? groupPath(groups, f.groupId).join(" › ") : ""}</span>
          {!isNew && <span> · {t("products.dialog.dates", { created: fmtDateTime(product.createdAt), updated: fmtDateTime(product.updatedAt) })}</span>}
        </>
      }
      icon={<Gem size={18} />}
      aside={
        !isNew && (
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS[product.status].pill}`}>
            <span className={`size-1.5 rounded-full ${STATUS[product.status].dot}`} />
            {t(STATUS_LABEL[product.status])}
          </span>
        )
      }
      width={880}
      onClose={onClose}
      onSubmit={() => void save(false)}
      footer={
        <DialogFooter
          error={firstError ?? serverError}
          hint={t("products.dialog.required")}
          saving={saving && !more}
          onClose={onClose}
          extra={
            isNew && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(true)}
                className="flex h-9 items-center rounded-md border border-line bg-white px-3.5 text-sm font-medium text-ink hover:border-gold hover:bg-gold/10 disabled:opacity-60"
              >
                {t("products.dialog.saveMore")}
              </button>
            )
          }
        />
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        <Section title={t("products.dialog.info")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <BranchField
              id="pd-branch"
              branches={branches}
              value={f.branchId}
              onChange={(v) => setF((x) => ({ ...x, branchId: v, supplierId: null }))}
              locked={!isNew}
              invalid={submitted && !!errors.branchId}
            />
            <Field label={`${t("products.col.group")} *`} htmlFor="pd-group" className="col-span-2">
              <select
                id="pd-group"
                value={f.groupId}
                onChange={(e) => {
                  const groupId = e.target.value;
                  setF((x) => ({ ...x, groupId, goldTypeId: isNew ? typeFor(groupId) : x.goldTypeId }));
                }}
                className={`${selectBase} ${bad("groupId")}`}
              >
                {!f.groupId && <option value="">{t("products.dialog.pickGroup")}</option>}
                {flatTree(groups).map(({ group: g, depth }) => (
                  <option key={g.id} value={g.id}>
                    {`${"\u00a0\u00a0\u00a0".repeat(depth)}${g.name}`}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t("products.col.code")} htmlFor="pd-code">
              <div className="relative">
                <input
                  id="pd-code"
                  value={f.code}
                  readOnly={!isNew}
                  tabIndex={isNew ? undefined : -1}
                  title={isNew ? undefined : t("common.codeLocked")}
                  onChange={(e) => isNew && set("code", e.target.value.toUpperCase())}
                  placeholder={isNew && f.groupId ? `${autoCodeHead(groups.find((g) => g.id === f.groupId)?.name ?? "")}… ${t("products.dialog.auto")}` : undefined}
                  autoComplete="off"
                  spellCheck={false}
                  className={`${inputBase} font-semibold tracking-wide tabular-nums placeholder:font-normal ${isNew ? bad("code") : "cursor-not-allowed bg-ivory! text-stone-500 focus:ring-0!"}`}
                />
              </div>
            </Field>
            <Field label={t("products.col.subCode")} htmlFor="pd-sub">
              <input id="pd-sub" value={f.subCode ?? ""} maxLength={50} onChange={(e) => set("subCode", e.target.value.toUpperCase())} autoComplete="off" className={`${inputBase} tabular-nums`} />
            </Field>
            <Field label={t("products.col.barcode")} htmlFor="pd-bar">
              <input
                id="pd-bar"
                value={f.barcode}
                maxLength={100}
                onChange={(e) => set("barcode", e.target.value)}
                placeholder={isNew || !product.barcode ? t("products.dialog.barcodeAuto") : undefined}
                autoComplete="off"
                spellCheck={false}
                className={`${inputBase} tabular-nums`}
              />
            </Field>
            <Field label={`${t("products.col.unit")} *`} htmlFor="pd-unit">
              <select id="pd-unit" value={f.unitId} onChange={(e) => set("unitId", e.target.value)} className={`${selectBase} ${bad("unitId")}`}>
                {!f.unitId && <option value="">{t("products.dialog.noUnits")}</option>}
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={`${t("products.col.name")} *`} htmlFor="pd-name" className="col-span-2">
              <input id="pd-name" autoFocus maxLength={255} value={f.name} onChange={(e) => set("name", e.target.value)} className={`${inputBase} font-medium ${bad("name")}`} />
            </Field>
            <Field label={t("products.col.vatName")} htmlFor="pd-vat">
              <input id="pd-vat" maxLength={255} value={f.vatName ?? ""} onChange={(e) => set("vatName", e.target.value)} placeholder={f.name} className={inputBase} />
            </Field>
            <Field label={t("products.col.supplier")} htmlFor="pd-sup">
              <select id="pd-sup" value={f.supplierId ?? ""} onChange={(e) => set("supplierId", e.target.value || null)} className={selectBase}>
                <option value="">—</option>
                {branchSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Section>

        <Section title={t("products.dialog.weight")} hint={t("products.dialog.weight.unit")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <Field label={`${t("products.col.karat")} *`} htmlFor="pd-karat">
              <select id="pd-karat" value={f.goldTypeId} onChange={(e) => set("goldTypeId", e.target.value)} className={`${selectBase} font-semibold text-gold-deep ${bad("goldTypeId")}`}>
                {!f.goldTypeId && <option value="">{t("products.dialog.noGoldTypes")}</option>}
                {typeOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.code}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`${t("products.col.gold")} *`}>
              <NumberInput kind="weight" label={t("products.col.gold")} value={f.goldWeight} onCommit={(v) => set("goldWeight", v)} live className={`${inputBase} ${bad("goldWeight")}`} />
            </Field>
            <Field label={t("products.col.stone")}>
              <NumberInput kind="weight" label={t("products.col.stone")} value={f.stoneWeight} onCommit={(v) => set("stoneWeight", v)} live className={inputBase} />
            </Field>
            <Field label={t("products.col.total")}>
              <output className="flex h-9 items-center justify-end rounded-md border border-dashed border-line bg-ivory/60 px-2.5 text-sm font-semibold text-ink tabular-nums">
                {fmtWeight(total)}
              </output>
            </Field>
          </div>
        </Section>

        <Section title={t("products.dialog.price")} hint={t("products.dialog.price.unit")}>
          <div className="grid grid-cols-4 gap-x-3 gap-y-2.5">
            <Field label={t("products.col.labor")}>
              <NumberInput kind="money" label={t("products.col.labor")} value={f.laborFee} onCommit={(v) => set("laborFee", v)} live className={inputBase} />
            </Field>
            <Field label={t("products.col.stoneFee")}>
              <NumberInput kind="money" label={t("products.col.stoneFee")} value={f.stoneFee} onCommit={(v) => set("stoneFee", v)} live className={inputBase} />
            </Field>
            <Field label={t("products.col.cost")}>
              <NumberInput kind="money" label={t("products.col.cost")} value={f.purchasePrice} onCommit={(v) => set("purchasePrice", v)} live className={inputBase} />
            </Field>
            <Field label={t("products.col.price")}>
              <NumberInput
                kind="money"
                label={t("products.col.price")}
                value={f.sellPrice ?? 0}
                onCommit={(v) => set("sellPrice", v > 0 ? v : null)}
                live
                className={`${inputBase} border-gold/60! bg-gold/[0.07]! font-bold`}
              />
            </Field>
            {!isNew && f.capitalCost > 0 && (
              <Field label={t("products.col.capital")}>
                <output className="flex h-9 items-center justify-end rounded-md border border-dashed border-line bg-ivory/60 px-2.5 text-sm text-stone-600 tabular-nums">
                  {fmtExact(f.capitalCost)}
                </output>
              </Field>
            )}
            <Field label={t("products.note")} htmlFor="pd-note" className={!isNew && f.capitalCost > 0 ? "col-span-3" : "col-span-4"}>
              <textarea id="pd-note" rows={2} maxLength={500} value={f.note ?? ""} onChange={(e) => set("note", e.target.value)} className={`${inputBase} h-auto resize-none py-1.5`} />
            </Field>
          </div>
        </Section>
      </div>
    </Modal>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <h3 className="text-xs font-bold tracking-[0.08em] text-gold-deep uppercase">{title}</h3>
        {hint && <span className="text-[11px] text-stone-400">{hint}</span>}
        <span aria-hidden className="h-px flex-1 self-center bg-line" />
      </div>
      {children}
    </section>
  );
}
