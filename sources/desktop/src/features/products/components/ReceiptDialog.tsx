import { useMemo, useState } from "react";
import { PackagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import type { Branch } from "../../branches/lib/types";
import { useSubmit } from "../../partners/components/fields";
import type { Supplier } from "../../partners/lib/types";
import type { GoldType } from "../../priceList/lib/types";
import { Field, selectBase } from "../../sales/components/ui";
import { fmtMoney, fmtWeight } from "../../sales/lib/format";
import type { Warehouse } from "../../warehouses/lib/types";
import type { Product } from "../lib/types";

export interface Receipt {
  warehouseId: string;
  /** null = giữ nhà cung cấp đang ghi trên từng món. */
  supplierId: string | null;
  ids: string[];
  printTags: boolean;
}

interface ReceiptDialogProps {
  /** Hàng chưa nhập kho mà phiếu bắt đầu với (đều được tích). */
  items: Product[];
  branches: Branch[];
  warehouses: Warehouse[];
  suppliers: Supplier[];
  goldTypes: GoldType[];
  onSave: (r: Receipt) => Promise<void>;
  onClose: () => void;
}

/**
 * "Nhập kho": đưa hàng chưa nhập kho của một chi nhánh vào một kho đang hoạt động của chính chi nhánh đó.
 * Hàng của nhiều chi nhánh thì chọn chi nhánh trước; mỗi lần nhập một chi nhánh.
 */
export default function ReceiptDialog({ items, branches, warehouses, suppliers, goldTypes, onSave, onClose }: ReceiptDialogProps) {
  const { t } = useTranslation();
  const branchIds = useMemo(() => [...new Set(items.map((p) => p.branchId))], [items]);
  const [branchId, setBranchId] = useState(branchIds[0] ?? "");
  const stores = warehouses.filter((w) => w.branchId === branchId && w.active);
  const sources = suppliers.filter((s) => s.branchId === branchId && s.active);
  const [warehouseId, setWarehouseId] = useState(stores[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState("");
  const shown = items.filter((p) => p.branchId === branchId);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(items.map((p) => p.id)));
  const [printTags, setPrintTags] = useState(() => items.some((p) => !p.tagPrintedAt));
  const { submitted, saving, serverError, submit } = useSubmit();

  const chosen = shown.filter((p) => picked.has(p.id));
  const sum = (f: (p: Product) => number) => chosen.reduce((s, p) => s + f(p), 0);
  const toggle = (pid: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(pid)) n.delete(pid);
      else n.add(pid);
      return n;
    });

  const error = !stores.length ? t("products.receipt.noStore") : !warehouseId ? t("products.receipt.pickStore") : !chosen.length ? t("products.receipt.nothing") : null;
  const save = () => submit(!error, () => onSave({ warehouseId, supplierId: supplierId || null, ids: chosen.map((p) => p.id), printTags }));

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 last:border-r-0";
  const num = "text-right tabular-nums";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 last:border-r-0";

  return (
    <Modal
      title={t("products.receipt.title")}
      subtitle={t("products.receipt.subtitle")}
      icon={<PackagePlus size={18} />}
      width={920}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <DialogFooter
          error={(submitted ? error : null) ?? serverError}
          hint={t("products.receipt.count", { count: chosen.length, total: shown.length })}
          saving={saving}
          onClose={onClose}
          submitLabel={t("products.receipt.save")}
          extra={
            <label className="mr-2 flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={printTags} onChange={(e) => setPrintTags(e.target.checked)} className="size-4 accent-ink" />
              {t("products.receipt.printTags")}
            </label>
          }
        />
      }
    >
      <div className="grid shrink-0 grid-cols-3 gap-x-3 gap-y-2.5 border-b border-line px-5 py-3">
        <Field label={t("common.branch")} htmlFor="rc-branch">
          <select
            id="rc-branch"
            value={branchId}
            disabled={branchIds.length < 2}
            onChange={(e) => {
              setBranchId(e.target.value);
              setWarehouseId(warehouses.find((w) => w.branchId === e.target.value && w.active)?.id ?? "");
              setSupplierId("");
            }}
            className={`${selectBase} disabled:bg-ivory disabled:text-stone-600`}
          >
            {branchIds.map((id) => {
              const b = branches.find((x) => x.id === id);
              return (
                <option key={id} value={id}>
                  {b ? `${b.code} · ${b.name}` : id}
                </option>
              );
            })}
          </select>
        </Field>
        <Field label={`${t("products.receipt.store")} *`} htmlFor="rc-store">
          <select id="rc-store" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className={`${selectBase} ${submitted && !warehouseId ? "border-red-400! bg-red-50!" : ""}`}>
            {!stores.length && <option value="">{t("products.receipt.noStore")}</option>}
            {stores.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} · {w.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("products.receipt.supplier")} htmlFor="rc-sup">
          <select id="rc-sup" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={selectBase}>
            <option value="">{t("products.receipt.keepSupplier")}</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="min-h-[160px] flex-1 overflow-auto">
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
          <colgroup>
            <col className="w-9" />
            <col className="w-[120px]" />
            <col />
            <col className="w-[60px]" />
            <col className="w-[84px]" />
            <col className="w-[84px]" />
            <col className="w-[110px]" />
            <col className="w-[110px]" />
          </colgroup>
          <thead>
            <tr>
              <th className={`${th} text-center`}>
                <input
                  type="checkbox"
                  checked={shown.length > 0 && chosen.length === shown.length}
                  onChange={(e) => setPicked(e.target.checked ? new Set(items.map((p) => p.id)) : new Set())}
                  aria-label={t("products.checkAll")}
                  className="size-4 cursor-pointer accent-ink align-middle"
                />
              </th>
              <th className={`${th} text-left`}>{t("products.col.code")}</th>
              <th className={`${th} text-left`}>{t("products.col.name")}</th>
              <th className={`${th} text-center`}>{t("products.col.karat")}</th>
              <th className={`${th} ${num}`}>{t("products.col.gold")}</th>
              <th className={`${th} ${num}`}>{t("products.col.total")}</th>
              <th className={`${th} ${num}`}>{t("products.col.cost")}</th>
              <th className={`${th} ${num}`}>{t("products.col.price")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const on = picked.has(p.id);
              return (
                <tr key={p.id} onClick={() => toggle(p.id)} className={`cursor-pointer ${on ? "text-ink" : "text-stone-400"} hover:bg-ivory/70`}>
                  <td className={`${td} text-center`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(p.id)}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={p.code}
                      className="size-4 cursor-pointer accent-ink align-middle"
                    />
                  </td>
                  <td className={`${td} truncate font-semibold tracking-wide tabular-nums`}>{p.code}</td>
                  <td className={`${td} truncate`} title={p.name}>
                    {p.name}
                  </td>
                  <td className={`${td} text-center font-semibold text-gold-deep`}>{goldTypes.find((g) => g.id === p.goldTypeId)?.code}</td>
                  <td className={`${td} ${num}`}>{fmtWeight(p.goldWeight)}</td>
                  <td className={`${td} ${num}`}>{fmtWeight(p.totalWeight)}</td>
                  <td className={`${td} ${num}`}>{fmtMoney(p.purchasePrice)}</td>
                  <td className={`${td} ${num} font-semibold`}>{p.sellPrice === null ? "—" : fmtMoney(p.sellPrice)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-ink tabular-nums">
              <td className={foot} />
              <td className={`${foot} font-normal text-stone-600`} colSpan={3}>
                {t("products.total")}
              </td>
              <td className={`${foot} ${num}`}>{fmtWeight(sum((p) => p.goldWeight))}</td>
              <td className={`${foot} ${num}`}>{fmtWeight(sum((p) => p.totalWeight))}</td>
              <td className={`${foot} ${num}`}>{fmtMoney(sum((p) => p.purchasePrice))}</td>
              <td className={`${foot} ${num}`}>{fmtMoney(sum((p) => p.sellPrice ?? 0))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Modal>
  );
}
