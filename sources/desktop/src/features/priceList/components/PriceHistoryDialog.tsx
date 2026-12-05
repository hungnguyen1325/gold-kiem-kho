import { useEffect, useState } from "react";
import { History, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import { errorText } from "../../branches/lib/errors";
import { fmtDateTime } from "../../products/lib/catalog";
import { fmtMoney } from "../../sales/lib/format";
import { fetchPriceHistory } from "../actions/goldTypes";
import { PRICE_KEYS, type GoldPrice, type GoldType } from "../lib/types";

/** "Lịch sử giá" của một tuổi vàng: mỗi lần đổi giá một dòng, mới nhất trước. Chỉ xem. */
export default function PriceHistoryDialog({ goldType, onClose }: { goldType: GoldType; onClose: () => void }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<GoldPrice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchPriceHistory(goldType.id).then(
      (r) => alive && setRows(r),
      (err) => alive && setError(errorText(err, t)),
    );
    return () => {
      alive = false;
    };
  }, [goldType.id, t]);

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 last:border-r-0";

  return (
    <Modal
      title={t("priceList.history.title", { code: goldType.code })}
      subtitle={goldType.name}
      icon={<History size={18} />}
      width={860}
      onClose={onClose}
      footer={<DialogFooter error={error} hint={rows ? t("priceList.history.count", { count: rows.length }) : ""} saving={false} onClose={onClose} readOnly />}
    >
      <div className="min-h-[200px] flex-1 overflow-auto">
        {rows === null && !error ? (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-stone-500">
            <Loader2 size={18} className="animate-spin text-gold-deep" />
            {t("common.loading")}
          </p>
        ) : (
          <table className="w-full table-fixed border-separate border-spacing-0 text-[13px]">
            <thead>
              <tr>
                <th className={`${th} w-[150px] text-left`}>{t("priceList.col.effectiveAt")}</th>
                {PRICE_KEYS.map((k) => (
                  <th key={k} className={`${th} text-right`}>
                    {t(`priceList.col.${k}`)}
                  </th>
                ))}
                <th className={`${th} w-[140px] text-left`}>{t("priceList.col.priceBy")}</th>
              </tr>
            </thead>
            <tbody>
              {(rows ?? []).map((p, i) => (
                <tr key={p.effectiveAt} className={i === 0 ? "font-semibold text-ink" : "text-stone-600"}>
                  <td className={`${td} tabular-nums`}>{fmtDateTime(p.effectiveAt)}</td>
                  {PRICE_KEYS.map((k) => (
                    <td key={k} className={`${td} text-right tabular-nums`}>
                      {fmtMoney(p[k])}
                    </td>
                  ))}
                  <td className={`${td} truncate`}>{p.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {rows?.length === 0 && <p className="py-10 text-center text-sm text-stone-500">{t("priceList.noPrice")}</p>}
      </div>
    </Modal>
  );
}
