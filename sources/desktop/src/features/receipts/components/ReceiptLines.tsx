import { PackageOpen, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GoldType } from "../../priceList/lib/types";
import type { ProductGroup, Unit } from "../../products/lib/types";
import { fmtExact, fmtMoney, fmtWeight } from "../../sales/lib/format";
import { capitalOf, goldOf, type ReceiptTotals } from "../lib/receipt";
import type { LineDraft } from "../lib/types";

interface ReceiptLinesProps {
  lines: LineDraft[];
  totals: ReceiptTotals;
  groups: ProductGroup[];
  goldTypes: GoldType[];
  units: Unit[];
  /** Dòng đang sửa trong panel nhập. */
  selectedKey: string | null;
  /** Phiếu đã lưu / chưa mở: chỉ xem, không chọn, không xóa. */
  readOnly: boolean;
  onSelect: (key: string) => void;
  onRemove: (key: string) => void;
}

/** Bảng các món của phiếu, dòng tổng dính dưới đáy. Bấm một dòng để sửa trong panel nhập phía dưới. */
export default function ReceiptLines({ lines, totals, groups, goldTypes, units, selectedKey, readOnly, onSelect, onRemove }: ReceiptLinesProps) {
  const { t } = useTranslation();
  const name = <T extends { id: string }>(list: T[], id: string, f: (x: T) => string) => {
    const x = list.find((i) => i.id === id);
    return x ? f(x) : "—";
  };

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 whitespace-nowrap last:border-r-0";
  const num = "text-right tabular-nums";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 whitespace-nowrap last:border-r-0";
  const auto = <span className="text-xs font-normal text-stone-400 italic">{t("receipts.line.auto")}</span>;

  if (lines.length === 0) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 text-center text-stone-400">
        <PackageOpen size={34} strokeWidth={1.5} />
        <p className="text-sm font-medium text-stone-500">{t("receipts.lines.empty")}</p>
        <p className="max-w-[360px] text-xs">{readOnly ? t("receipts.lines.emptyLocked") : t("receipts.lines.emptyHint")}</p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      {/* h-full: bảng cao tối thiểu bằng khung cuộn (bảng coi height như min-height). */}
      <table className="h-full w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th className={`${th} w-10 text-center`}>#</th>
            <th className={`${th} text-left`}>{t("products.col.code")}</th>
            <th className={`${th} text-left`}>{t("products.col.barcode")}</th>
            <th className={`${th} min-w-[180px] text-left`}>{t("products.col.name")}</th>
            <th className={`${th} text-left`}>{t("products.col.group")}</th>
            <th className={`${th} text-left`}>{t("products.col.karat")}</th>
            <th className={`${th} text-left`}>{t("products.col.unit")}</th>
            <th className={`${th} text-right`}>{t("products.col.total")}</th>
            <th className={`${th} text-right`}>{t("products.col.stone")}</th>
            <th className={`${th} text-right`}>{t("products.col.gold")}</th>
            <th className={`${th} text-right`}>{t("products.col.labor")}</th>
            <th className={`${th} text-right`}>{t("products.col.stoneFee")}</th>
            <th className={`${th} text-right`}>{t("receipts.col.purchase")}</th>
            <th className={`${th} text-right`}>{t("products.col.capital")}</th>
            <th className={`${th} text-right`}>{t("products.col.price")}</th>
            {!readOnly && <th className={`${th} w-9`} aria-label={t("receipts.line.remove")} />}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            const active = l.key === selectedKey;
            return (
              <tr
                key={l.key}
                onClick={readOnly ? undefined : () => onSelect(l.key)}
                aria-selected={active}
                className={`${readOnly ? "" : "cursor-pointer"} ${active ? "bg-gold/15" : i % 2 ? "bg-ivory/30 hover:bg-gold/5" : "bg-white hover:bg-gold/5"}`}
              >
                <td className={`${td} text-center text-stone-400 tabular-nums`}>{i + 1}</td>
                <td className={`${td} font-semibold tracking-wide tabular-nums`}>{l.code || auto}</td>
                <td className={`${td} tabular-nums`}>{l.barcode || auto}</td>
                <td className={`${td} max-w-[260px] truncate font-medium text-ink`} title={l.name}>
                  {l.name}
                </td>
                <td className={`${td} text-stone-600`}>{name(groups, l.groupId, (g) => g.name)}</td>
                <td className={`${td} font-semibold text-gold-deep`}>{name(goldTypes, l.goldTypeId, (g) => g.code)}</td>
                <td className={`${td} text-stone-600`}>{name(units, l.unitId, (u) => u.name)}</td>
                <td className={`${td} ${num} font-semibold`}>{fmtWeight(l.totalWeight)}</td>
                <td className={`${td} ${num} text-stone-500`}>{l.stoneWeight ? fmtWeight(l.stoneWeight) : ""}</td>
                <td className={`${td} ${num}`}>{fmtWeight(goldOf(l))}</td>
                <td className={`${td} ${num}`}>{l.laborFee ? fmtMoney(l.laborFee) : ""}</td>
                <td className={`${td} ${num}`}>{l.stoneFee ? fmtMoney(l.stoneFee) : ""}</td>
                <td className={`${td} ${num} text-stone-600`}>{l.purchasePrice ? fmtMoney(l.purchasePrice) : ""}</td>
                <td className={`${td} ${num} font-semibold text-ink`}>{fmtExact(capitalOf(l))}</td>
                <td className={`${td} ${num}`}>{l.sellPrice ? fmtMoney(l.sellPrice) : ""}</td>
                {!readOnly && (
                  <td className={`${td} px-1 text-center`}>
                    <button
                      type="button"
                      title={t("receipts.line.remove")}
                      aria-label={t("receipts.line.remove")}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(l.key);
                      }}
                      className="rounded p-1 text-stone-400 outline-none hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-200"
                    >
                      <X size={14} />
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
          {/* Dòng đệm: hút phần trống để dòng tổng luôn nằm ở đáy khung, kể cả khi ít dòng. */}
          <tr aria-hidden className="h-full">
            <td colSpan={readOnly ? 15 : 16} className="p-0" />
          </tr>
        </tbody>
        <tfoot className="font-semibold text-ink">
          <tr>
            <td className={foot} colSpan={7}>
              {t("receipts.lines.total", { count: totals.count })}
            </td>
            <td className={`${foot} ${num}`}>{fmtWeight(totals.totalWeight)}</td>
            <td className={`${foot} ${num} text-stone-500`}>{totals.stoneWeight ? fmtWeight(totals.stoneWeight) : ""}</td>
            <td className={`${foot} ${num}`}>{fmtWeight(totals.goldWeight)}</td>
            <td className={foot} colSpan={3} />
            <td className={`${foot} ${num} text-gold-deep`}>{fmtExact(totals.cost)}</td>
            <td className={`${foot} ${num}`}>{totals.sell ? fmtMoney(totals.sell) : ""}</td>
            {!readOnly && <td className={foot} />}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
