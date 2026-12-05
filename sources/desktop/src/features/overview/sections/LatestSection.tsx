import { ReceiptText } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import { fmtTransactionDate } from "../../products/lib/catalog";
import { fmtMoney } from "../../sales/lib/format";
import type { OverviewData } from "../actions/overview";

type Row = OverviewData["latest"][number];
/** Chiều cao bảng: tiêu đề + 8 dòng (server trả tối đa 8 hóa đơn). */
const TABLE_HEIGHT = 34 + 8 * 36;

/** Các hóa đơn đã thu chi mới nhất trong kỳ. */
export default function LatestSection({ rows, loading, rangeLabel }: { rows: Row[]; loading: boolean; rangeLabel: string }) {
  const { t } = useTranslation();
  const money = (n: number) => <span className="tabular-nums">{fmtMoney(n)} đ</span>;
  const columns: Column<Row>[] = [
    { key: "no", header: t("dashboard.latest.no"), width: 150, render: (r) => <span className="font-semibold tracking-wide tabular-nums">{r.invoiceNo}</span> },
    { key: "time", header: t("dashboard.latest.time"), width: 190, render: (r) => <span className="tabular-nums">{fmtTransactionDate(r.invoiceDate, r.transactionTime)}</span> },
    { key: "employee", header: t("dashboard.latest.employee"), render: (r) => r.employeeName || "—" },
    { key: "sell", header: t("dashboard.latest.sell"), width: 170, align: "right", render: (r) => money(r.sellAmount) },
    { key: "buy", header: t("dashboard.latest.buy"), width: 170, align: "right", render: (r) => money(r.buyAmount) },
  ];

  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-paper" aria-busy={loading}>
      <div className="border-b border-line p-4">
        <h2 className="text-[15px] font-semibold text-ink">{t("dashboard.latest.title")}</h2>
        <p className="mt-0.5 text-xs text-stone-500">{t("dashboard.latest.desc", { range: rangeLabel })}</p>
      </div>
      <div className="flex flex-col" style={{ height: TABLE_HEIGHT }}>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.id}
          storageKey="overviewLatest"
          empty={loading ? undefined : { icon: <ReceiptText size={26} />, title: t("dashboard.latest.empty") }}
        />
      </div>
    </section>
  );
}
