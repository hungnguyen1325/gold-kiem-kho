import type { ReactNode } from "react";
import { Banknote, Landmark, Truck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Supplier } from "../../partners/lib/types";
import NumberInput from "../../sales/components/NumberInput";
import { card, selectBase } from "../../sales/components/ui";
import { fmtExact, fmtMoney, fmtWeight } from "../../sales/lib/format";
import type { ReceiptTotals } from "../lib/receipt";

interface SupplierPanelProps {
  totals: ReceiptTotals;
  /** Nhà cung cấp của chi nhánh đang lập phiếu. */
  suppliers: Supplier[];
  supplierId: string;
  onSupplier: (id: string) => void;
  cash: number;
  transfer: number;
  onCash: (v: number) => void;
  onTransfer: (v: number) => void;
}

/** Ô trông như ô nhập có khung; NumberInput bên trong không có khung. */
const tile = "flex min-w-0 flex-col gap-1 rounded-md border px-2.5 py-2 transition-colors";
const editable = `${tile} cursor-text border-line bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 hover:border-stone-300`;
const bare = "h-[22px] w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-stone-300";

/**
 * Cột phải của trang Nhập hàng:
 *   1 · tổng hợp phiếu (số món, trọng lượng)
 *   2 · số tiền phải trả nhà cung cấp (tổng tiền vốn)
 *   3 · nhà cung cấp và cách trả: tiền mặt / chuyển khoản, phần còn lại ghi nợ.
 */
export default function SupplierPanel({ totals: s, suppliers, supplierId, onSupplier, cash, transfer, onCash, onTransfer }: SupplierPanelProps) {
  const { t } = useTranslation();
  const paid = cash + transfer;
  const debt = Math.round((s.cost - paid) * 1e6) / 1e6;
  const over = debt < 0;
  const off = s.cost === 0;

  return (
    <>
      <section aria-label={t("receipts.sum.title")} className={`${card} flex shrink-0 flex-col px-3.5 pt-2 pb-2 text-sm`}>
        <p className="pb-1 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">{t("receipts.sum.title")}</p>
        <Line label={t("receipts.sum.count")}>
          <b className="tabular-nums">{s.count}</b>
        </Line>
        <Line label={t("receipts.sum.totalWeight")}>
          <b className="tabular-nums">{fmtWeight(s.totalWeight)}</b>
        </Line>
        <Line label={t("receipts.sum.stoneWeight")}>
          <span className="text-stone-500 tabular-nums">{fmtWeight(s.stoneWeight)}</span>
        </Line>
        <Line label={t("receipts.sum.goldWeight")}>
          <b className="text-gold-deep tabular-nums">{fmtWeight(s.goldWeight)}</b>
        </Line>
        <Line label={t("receipts.sum.sell")}>
          <span className="text-stone-600 tabular-nums">{s.sell ? fmtMoney(s.sell) : "—"}</span>
        </Line>
      </section>

      <section aria-label={t("receipts.pay.title")} className={`${card} flex shrink-0 flex-col`}>
        <div className="mx-2 mt-2 rounded-lg bg-ink px-3.5 py-2 text-paper">
          <p className="text-[11px] font-semibold tracking-[0.12em] uppercase opacity-85">{t("receipts.pay.due")}</p>
          <p className="mt-0.5 text-right text-[30px] leading-none font-bold tracking-tight text-gold tabular-nums">
            {fmtExact(s.cost)}
            <span className="ml-1 text-base font-semibold opacity-70">đ</span>
          </p>
        </div>

        <div className="flex flex-col gap-2.5 px-3.5 pt-2.5 pb-3">
          <label className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">
              <Truck size={13} /> {t("receipts.pay.supplier")}
            </span>
            <select value={supplierId} onChange={(e) => onSupplier(e.target.value)} className={`${selectBase} h-8!`}>
              <option value="">{t("receipts.pay.noSupplier")}</option>
              {suppliers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>

          <div className={off ? "pointer-events-none opacity-50" : ""}>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold tracking-[0.1em] text-stone-500 uppercase">{t("receipts.pay.method")}</p>
              <div className="flex gap-1 text-[11px] font-medium">
                <Quick onClick={() => { onTransfer(0); onCash(s.cost); }}>{t("receipts.pay.allCash")}</Quick>
                <Quick onClick={() => { onCash(0); onTransfer(s.cost); }}>{t("receipts.pay.allTransfer")}</Quick>
                <Quick onClick={() => { onCash(0); onTransfer(0); }}>{t("receipts.pay.none")}</Quick>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className={editable}>
                <span className="flex items-center gap-1.5 text-xs text-stone-600">
                  <Banknote size={14} className="text-emerald-600" /> {t("receipts.pay.cash")}
                </span>
                <NumberInput kind="money" label={t("receipts.pay.cash")} value={cash} onCommit={onCash} live disabled={off} className={bare} />
              </label>
              <label className={editable}>
                <span className="flex items-center gap-1.5 text-xs text-stone-600">
                  <Landmark size={14} className="text-sky-600" /> {t("receipts.pay.transfer")}
                </span>
                <NumberInput kind="money" label={t("receipts.pay.transfer")} value={transfer} onCommit={onTransfer} live disabled={off} className={bare} />
              </label>
            </div>
          </div>

          <div className={`flex items-center justify-between rounded-md px-3 py-2 ${over ? "bg-red-50 text-red-700 ring-1 ring-red-200 ring-inset" : debt > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
            <span className="text-xs font-semibold tracking-[0.06em] uppercase">
              {over ? t("receipts.pay.over") : debt > 0 ? t("receipts.pay.debt") : t("receipts.pay.settled")}
            </span>
            <span className="text-lg font-bold tabular-nums">{fmtExact(Math.abs(debt))}</span>
          </div>
        </div>
      </section>
    </>
  );
}

function Quick({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded px-1.5 py-0.5 text-stone-500 outline-none transition-colors hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50">
      {children}
    </button>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-3 border-b border-dashed border-line/80 py-0.5 last:border-b-0">
      <span className="whitespace-nowrap text-stone-600">{label}</span>
      {children}
    </div>
  );
}
