import { useState } from "react";
import { TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import { useSubmit } from "../../partners/components/fields";
import { fmtDateTime } from "../../products/lib/catalog";
import NumberInput from "../../sales/components/NumberInput";
import { Field, inputBase } from "../../sales/components/ui";
import { fmtMoney } from "../../sales/lib/format";
import { PRICE_KEYS, type GoldType, type PriceBoardInput, type PriceFields } from "../lib/types";

const blank: PriceFields = { retailBuyPrice: 0, retailSellPrice: 0, wholesaleBuyPrice: 0, wholesaleSellPrice: 0 };
const same = (a: PriceFields, b: PriceFields | null) => !!b && PRICE_KEYS.every((k) => a[k] === b[k]);

/**
 * "Cập nhật giá": một bảng gõ giá mới cho mọi tuổi vàng đang dùng, điền sẵn giá hiện tại.
 * Chỉ gửi các dòng có giá đổi (hoặc chưa có giá); tất cả cùng một thời điểm hiệu lực.
 */
export default function PriceUpdateDialog({ types, onSave, onClose }: { types: GoldType[]; onSave: (input: PriceBoardInput) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const rows = types.filter((g) => g.active);
  const [prices, setPrices] = useState<Record<string, PriceFields>>(() =>
    Object.fromEntries(rows.map((g) => [g.id, g.price ? { ...g.price } : { ...blank }])),
  );
  const [effectiveAt, setEffectiveAt] = useState("");
  const { submitted, saving, serverError, submit } = useSubmit();

  const changed = rows.filter((g) => !same(prices[g.id], g.price));
  const errors = {
    none: changed.length === 0 ? t("priceList.update.nothing") : null,
    sell: changed.some((g) => prices[g.id].retailSellPrice < prices[g.id].retailBuyPrice || prices[g.id].wholesaleSellPrice < prices[g.id].wholesaleBuyPrice)
      ? t("priceList.update.sellBelowBuy")
      : null,
  };
  const firstError = submitted ? (errors.none ?? errors.sell) : null;

  const set = (id: string, k: keyof PriceFields, v: number) => setPrices((p) => ({ ...p, [id]: { ...p[id], [k]: v } }));
  const save = () =>
    submit(!errors.none && !errors.sell, () =>
      onSave({
        effectiveAt: effectiveAt ? new Date(effectiveAt).toISOString() : null,
        items: changed.map((g) => ({ goldTypeId: g.id, ...prices[g.id] })),
      }),
    );

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-1.5 py-1 last:border-r-0";
  const num = `${inputBase} h-8 tabular-nums`;

  return (
    <Modal
      title={t("priceList.update.title")}
      subtitle={t("priceList.update.subtitle")}
      icon={<TrendingUp size={18} />}
      width={920}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <DialogFooter
          error={firstError ?? serverError}
          hint={t("priceList.update.changed", { count: changed.length })}
          saving={saving}
          onClose={onClose}
          submitLabel={t("priceList.update.save")}
        />
      }
    >
      <div className="flex shrink-0 items-end gap-3 border-b border-line px-5 py-3">
        <Field label={t("priceList.update.effectiveAt")} htmlFor="pu-at" className="w-[230px]">
          <input id="pu-at" type="datetime-local" value={effectiveAt} onChange={(e) => setEffectiveAt(e.target.value)} className={`${inputBase} tabular-nums`} />
        </Field>
        <p className="pb-2 text-xs text-stone-500">{t("priceList.update.effectiveHint")}</p>
      </div>
      <div className="min-h-[160px] flex-1 overflow-auto">
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
          <colgroup>
            <col className="w-[180px]" />
            <col />
            <col />
            <col />
            <col />
            <col className="w-[150px]" />
          </colgroup>
          <thead>
            <tr>
              <th className={`${th} text-left`}>{t("priceList.col.type")}</th>
              {PRICE_KEYS.map((k) => (
                <th key={k} className={`${th} text-right`}>
                  {t(`priceList.col.${k}`)}
                </th>
              ))}
              <th className={`${th} text-left`}>{t("priceList.col.current")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((g, i) => {
              const dirty = !same(prices[g.id], g.price);
              return (
                <tr key={g.id} className={dirty ? "bg-gold/[0.07]" : ""}>
                  <td className={`${td} px-2`}>
                    <span className="font-semibold text-gold-deep">{g.code}</span>
                    <span className="ml-1.5 text-stone-500" title={g.name}>
                      {g.name}
                    </span>
                  </td>
                  {PRICE_KEYS.map((k, j) => (
                    <td key={k} className={td}>
                      <NumberInput kind="money" label={`${g.code} · ${t(`priceList.col.${k}`)}`} value={prices[g.id][k]} onCommit={(v) => set(g.id, k, v)} live autoFocus={i === 0 && j === 0} className={num} />
                    </td>
                  ))}
                  <td className={`${td} px-2 text-xs text-stone-500`} title={g.price ? `${fmtMoney(g.price.retailBuyPrice)} / ${fmtMoney(g.price.retailSellPrice)}` : undefined}>
                    {g.price ? fmtDateTime(g.price.effectiveAt) : t("priceList.noPrice")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 py-10 text-center text-sm text-stone-500">{t("priceList.update.noTypes")}</p>}
      </div>
    </Modal>
  );
}
