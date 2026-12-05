import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { authRequest } from "../../../libs/api";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import DialogFooter from "../../../components/ui/DialogFooter";
import Modal from "../../../components/ui/Modal";
import ToolButton from "../../../components/ui/ToolButton";
import { useToast } from "../../../components/ui/Toast";
import EmployeeSelect from "../../employees/components/EmployeeSelect";
import { errorText } from "../../branches/lib/errors";
import { fetchInvoices, type SalesInvoice } from "../../sales/actions/sales";
import { card, Field } from "../../sales/components/ui";
import { fmtMoney } from "../../sales/lib/format";
import { fmtTransactionDate } from "../../products/lib/catalog";
import { useAsyncData } from "../../reports/lib/useAsyncData";
import type { PaymentMethod } from "../lib/types";
import PaymentAccountSelect, { usablePaymentAccount } from "./PaymentAccountSelect";
import VietQrCode from "./VietQrCode";

/** Hiện tối đa chừng này dòng, nhiều hơn thì cuộn trong khung. */
const VISIBLE_ROWS = 5;
const ROW_H = 36;
const HEAD_H = 34;

const amountTone = (n: number) => (n > 0 ? "text-emerald-700" : n < 0 ? "text-red-700" : "text-stone-500");

/** Hóa đơn mua bán đang treo: hàng đợi thu chi, chưa ghi tiền, chưa xuất kho. */
export default function PendingInvoices({ branchId, methods, onSettled }: {
  branchId: string | null;
  methods: PaymentMethod[];
  onSettled: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const state = useAsyncData<SalesInvoice[]>([], () => fetchInvoices({ branchId, status: "PENDING" }), [branchId]);
  useEffect(() => {
    const refresh = () => state.reload();
    window.addEventListener("transactions-changed", refresh);
    return () => window.removeEventListener("transactions-changed", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [selected, setSelected] = useState<SalesInvoice | null>(null);
  const [methodId, setMethodId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const usable = methods.filter(usablePaymentAccount);
  const method = methods.find((m) => m.id === methodId) ?? null;
  useEffect(() => {
    setSelected(null);
  }, [branchId]);

  const open = (row: SalesInvoice) => {
    setSelected(row);
    setMethodId(usable[0]?.id ?? "");
    setEmployeeId("");
    setError(null);
  };
  const confirm = async () => {
    if (!selected || busy) return;
    if (!methodId) return setError(t("pending.need.method"));
    if (!employeeId) return setError(t("pending.need.employee"));
    setBusy(true);
    setError(null);
    try {
      await authRequest(`/sales-invoices/${selected.id}/settle`, { method: "POST", body: { paymentMethodId: methodId, employeeId } });
      setSelected(null);
      window.dispatchEvent(new Event("transactions-changed"));
      toast.success(t("pending.settled", { no: selected.invoiceNo }));
      await onSettled();
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<SalesInvoice>[] = [
    { key: "no", header: t("pending.col.no"), width: 140, render: (r) => <span className="font-semibold tracking-wide tabular-nums">{r.invoiceNo}</span> },
    { key: "date", header: t("cash.col.date"), width: 170, align: "center", render: (r) => <span className="tabular-nums">{fmtTransactionDate(r.invoiceDate, r.transactionTime)}</span> },
    { key: "customer", header: t("pending.col.customer"), render: (r) => r.customerName || t("pending.walkIn"), title: (r) => r.customerName },
    { key: "employee", header: t("cash.col.employee"), width: 170, render: (r) => r.employeeName || r.staffName },
    {
      key: "amount",
      header: t("pending.col.amount"),
      width: 170,
      align: "right",
      render: (r) => (
        <span className={`font-semibold ${amountTone(r.netAmount)}`}>
          <span className="mr-1 text-[11px] font-medium text-stone-500">{r.netAmount < 0 ? t("cash.col.out") : r.netAmount > 0 ? t("cash.col.in") : t("pending.offset")}</span>
          {fmtMoney(Math.abs(r.netAmount))}
        </span>
      ),
    },
    {
      key: "action",
      header: "",
      width: 150,
      align: "center",
      render: (r) => (
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            open(r);
          }}
          className="h-7 rounded-md bg-ink px-2.5 text-xs font-semibold text-paper outline-none hover:bg-ink/85 focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-50"
        >
          {t("pending.confirm")}
        </button>
      ),
    },
  ];

  const rows = state.data;
  const count = state.status === "ready" ? rows.length : 0;

  return (
    <section className={`${card} flex shrink-0 flex-col overflow-hidden ${count ? "border-gold/50" : ""}`} aria-busy={state.status === "loading"}>
      <div className={`flex h-10 shrink-0 items-center gap-2 pr-2 pl-3 ${count ? "border-b border-line" : ""}`}>
        <Clock size={15} className="text-gold-deep" />
        <h2 className="text-sm font-semibold text-ink">{t("pending.title")}</h2>
        {count > 0 && <span className="rounded-full bg-gold/25 px-1.5 text-[11px] font-semibold text-gold-deep tabular-nums">{count}</span>}
        <span className="truncate text-xs text-stone-500">
          ·{" "}
          {state.status === "loading" ? t("common.loading") : state.status === "error" ? <span className="text-red-600">{state.error}</span> : count ? t("pending.hint") : t("pending.none")}
        </span>
        <span className="flex-1" />
        <ToolButton onClick={state.reload} disabled={busy || state.status === "loading"} title={t("pending.reload")}>
          {state.status === "loading" ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </ToolButton>
      </div>
      {count > 0 && (
        <div className="flex flex-col" style={{ height: HEAD_H + Math.min(count, VISIBLE_ROWS) * ROW_H }}>
          <DataTable rows={rows} columns={columns} rowKey={(r) => r.id} storageKey="pendingInvoices" />
        </div>
      )}

      {selected && (
        <Modal
          title={t("pending.dialog", { no: selected.invoiceNo })}
          subtitle={`${selected.customerName || t("pending.walkIn")} · ${fmtTransactionDate(selected.invoiceDate, selected.transactionTime)}`}
          icon={<CheckCircle2 size={18} />}
          width={560}
          onClose={() => {
            if (!busy) setSelected(null);
          }}
          onSubmit={() => void confirm()}
          footer={<DialogFooter error={error} hint={t("pending.dialog.hint")} saving={busy} onClose={() => setSelected(null)} submitLabel={t("pending.confirm")} />}
        >
          <div className="flex flex-col gap-3 px-5 py-4">
            <div className="flex items-baseline justify-between rounded-lg border border-line bg-ivory/50 px-4 py-3">
              <span className="text-sm font-medium text-stone-600">
                {selected.netAmount < 0 ? t("pending.payOut") : selected.netAmount > 0 ? t("pending.takeIn") : t("pending.offsetOnly")}
              </span>
              <span className={`text-2xl font-bold tabular-nums ${amountTone(selected.netAmount)}`}>
                {fmtMoney(Math.abs(selected.netAmount))} <span className="text-sm font-medium text-stone-400">đ</span>
              </span>
            </div>
            <Field label={`${t("pending.account")} *`}>
              <PaymentAccountSelect methods={methods} disabled={busy} value={methodId} onChange={setMethodId} />
            </Field>
            <Field label={`${t("pending.employee")} *`}>
              <EmployeeSelect value={employeeId} disabled={busy} onChange={setEmployeeId} />
            </Field>
            {/* Khách trả bằng chuyển khoản: mã QR có sẵn số tiền và nội dung là số hóa đơn để đối chiếu. */}
            {method?.kind === "BANK" && selected.netAmount > 0 && (
              <div className="flex flex-col gap-1.5">
                <VietQrCode method={method} amount={selected.netAmount} note={selected.invoiceNo} />
                <p className="text-xs text-stone-500">{t("qr.confirmHint")}</p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </section>
  );
}
