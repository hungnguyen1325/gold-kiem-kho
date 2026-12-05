import EmployeeSelect from "../../employees/components/EmployeeSelect";
import type { ReactNode } from "react";
import { ChevronDown, Lock, NotebookPen, PackagePlus, Warehouse as WarehouseIcon, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Branch } from "../../branches/lib/types";
import { card } from "../../sales/components/ui";
import type { Warehouse } from "../../warehouses/lib/types";

export interface ReceiptHead {
  employeeId?: string | null;
  employeeName?: string | null;
  branchId: string;
  warehouseId: string;
  /** yyyy-MM-dd */
  date: string;
  transactionTime?: string | null;
  note: string;
}

interface ReceiptBarProps {
  head: ReceiptHead;
  onHead: (patch: Partial<ReceiptHead>) => void;
  /** Số phiếu của phiếu đã lưu; phiếu mới thì server cấp khi lưu. */
  receiptNo: string | null;
  staff: string;
  branches: Branch[];
  warehouses: Warehouse[];
  /** Chưa bấm "Phiếu mới": mọi ô chỉ xem. */
  locked: boolean;
  /** Đã có dòng hàng: không đổi chi nhánh nữa (mã hàng, nhà cung cấp thuộc chi nhánh). */
  branchLocked: boolean;
}

/** Ô chữ bên trong một ô của thanh: không có khung riêng, cả ô là khung. */
const value = "h-6 w-full min-w-0 bg-transparent p-0 text-sm leading-6 font-medium outline-none disabled:cursor-default";

/**
 * Thanh trên cùng của trang Nhập hàng, cùng kiểu thanh chứng từ của Mua bán:
 *   [Phiếu nhập · PN… | Ngày nhập | Người lập]  [Chi nhánh | Kho nhập]  [Ghi chú]
 */
export default function ReceiptBar({ head, onHead, receiptNo, branches, warehouses, locked, branchLocked }: ReceiptBarProps) {
  const { t } = useTranslation();
  const stores = warehouses.filter((w) => w.branchId === head.branchId && (w.active || w.id === head.warehouseId));
  const usable = branches.filter((b) => b.active || b.id === head.branchId);

  return (
    <div className={`${card} flex shrink-0 flex-wrap items-start gap-2 p-2`}>
      <fieldset disabled={locked} className="flex min-w-0 flex-1 flex-wrap gap-2">
        <Group label={t("receipts.doc.group")} className="min-w-[310px] flex-[2]">
          <Tab icon={PackagePlus} label={t("receipts.doc.tab")} />
          <Cell className="min-w-[130px] flex-[1.15] bg-amber-50" caption={<span className="font-semibold text-gold-deep">{t("receipts.doc.no")}</span>}>
            <span className="flex items-center gap-1.5" title={t("receipts.doc.auto")}>
              <input
                aria-label={t("receipts.doc.no")}
                value={receiptNo ?? ""}
                placeholder={locked ? "—" : t("receipts.doc.autoShort")}
                readOnly
                disabled
                tabIndex={-1}
                className={`${value} font-bold tracking-wide text-ink tabular-nums placeholder:font-normal placeholder:text-stone-400`}
              />
              <Lock size={12} aria-hidden className="shrink-0 text-gold-deep opacity-60" />
            </span>
          </Cell>
          <Cell caption={t("receipts.doc.date")} className="min-w-[132px] flex-1">
            <input
              type="date"
              value={head.date}
              onChange={(e) => onHead({ date: e.target.value })}
              className={`${value} text-ink tabular-nums disabled:text-stone-600 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-50 disabled:[&::-webkit-calendar-picker-indicator]:hidden`}
            />
          </Cell>
        </Group>

        <Group label="Nhân viên phụ trách" className="min-w-[200px] flex-1"><Cell caption="Nhân viên phụ trách"><EmployeeSelect compact value={head.employeeId} name={head.employeeName} disabled={locked} onChange={employeeId => onHead({ employeeId })} /></Cell></Group>
        <Group label={t("receipts.doc.store")} className="min-w-[300px] flex-[2]">
          <Tab icon={WarehouseIcon} label={t("receipts.doc.tab.store")} />
          <Cell caption={t("receipts.doc.branch")}>
            <Select
              label={t("receipts.doc.branch")}
              value={head.branchId}
              disabled={branchLocked}
              title={branchLocked ? t("receipts.doc.branchLocked") : undefined}
              onChange={(branchId) => onHead({ branchId })}
              options={usable.map((b) => ({ id: b.id, name: b.name }))}
            />
          </Cell>
          <Cell caption={`${t("receipts.doc.warehouse")} *`}>
            <Select
              label={t("receipts.doc.warehouse")}
              value={head.warehouseId}
              blank={locked ? "" : t("receipts.doc.pickWarehouse")}
              onChange={(warehouseId) => onHead({ warehouseId })}
              options={stores.map((w) => ({ id: w.id, name: w.name }))}
            />
          </Cell>
        </Group>

        <Group label={t("receipts.doc.note")} className="min-w-[200px] flex-[2]">
          <Tab icon={NotebookPen} label={t("receipts.doc.tab.note")} />
          <Cell caption={t("receipts.doc.note")}>
            <input
              aria-label={t("receipts.doc.note")}
              value={head.note}
              maxLength={500}
              onChange={(e) => onHead({ note: e.target.value })}
              className={`${value} text-ink placeholder:font-normal placeholder:text-stone-300 disabled:text-stone-600`}
              placeholder={locked ? "" : t("receipts.doc.notePlaceholder")}
            />
          </Cell>
        </Group>
      </fieldset>
    </div>
  );
}

/** Một khối các ô liền nhau; nền ngà khi không sửa được gì bên trong. */
function Group({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex min-h-[56px] min-w-0 divide-x divide-line/80 overflow-hidden rounded-md border border-line bg-ivory/60 transition-colors has-[:enabled]:bg-white ${className}`}
    >
      {children}
    </div>
  );
}

/** Ô có chú thích; bấm vào đâu trong ô cũng vào ô nhập. */
function Cell({ caption, className = "flex-1", children }: { caption: ReactNode; className?: string; children: ReactNode }) {
  return (
    <label
      className={`relative flex min-w-0 flex-col justify-center gap-0.5 px-3 py-1 transition-colors focus-within:bg-gold/10 focus-within:shadow-[inset_0_-2px_0_var(--color-gold)] has-[:enabled]:cursor-pointer has-[:enabled]:hover:bg-gold/5 ${className}`}
    >
      <span className="shrink-0 truncate text-[11px] leading-4 text-stone-500">{caption}</span>
      {children}
    </label>
  );
}

/** Đầu khối màu vàng: biểu tượng và tên ngắn. */
function Tab({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span aria-hidden className="flex min-w-10 shrink-0 flex-col items-center justify-center gap-0.5 bg-gold/20 px-1.5 text-[10px] font-bold tracking-wide text-gold-deep uppercase">
      <Icon size={15} strokeWidth={2.4} />
      {label}
    </span>
  );
}

function Select({
  label,
  value: v,
  options,
  blank,
  disabled,
  title,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; name: string }[];
  blank?: string;
  disabled?: boolean;
  title?: string;
  onChange: (v: string) => void;
}) {
  return (
    <span className="relative flex w-full min-w-0 items-center" title={title}>
      <select
        aria-label={label}
        value={v}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${value} peer cursor-pointer appearance-none truncate pr-5 text-ink disabled:text-stone-600`}
      >
        {(blank !== undefined || !v) && <option value="">{blank ?? ""}</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
      <ChevronDown size={14} aria-hidden className="pointer-events-none absolute right-0 text-stone-400 peer-disabled:hidden" />
    </span>
  );
}
