import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Landmark, Loader2, PencilLine, RefreshCw, Scale, Trash2, Wallet } from "lucide-react";
import { useTranslation } from "react-i18next";
import AddButton from "../../components/ui/AddButton";
import DataTable, { type Column } from "../../components/ui/DataTable";
import ListTitle from "../../components/ui/ListTitle";
import SearchBox from "../../components/ui/SearchBox";
import StatTile from "../../components/ui/StatTile";
import { useToast } from "../../components/ui/Toast";
import ToolButton from "../../components/ui/ToolButton";
import useConfirm from "../../components/ui/useConfirm";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { fmtTransactionDate, fmtDateTime, fold } from "../products/lib/catalog";
import { card, inputBase } from "../sales/components/ui";
import { fmtMoney } from "../sales/lib/format";
import { localToday } from "../sales/lib/invoice";
import { cashVouchersApi, paymentMethodsApi, postingRulesApi } from "./actions/finance";
import PendingInvoices from "./components/PendingInvoices";
import VoucherDialog from "./components/VoucherDialog";
import type { CashVoucher, PaymentMethod, PostingRule, VoucherKind } from "./lib/types";

const box = `${inputBase} h-8! w-[150px]! shrink-0`;

export const KIND_TONE: Record<VoucherKind, string> = {
  RECEIPT: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PAYMENT: "bg-red-50 text-red-700 ring-red-200",
};

/**
 * "Thu chi": phiếu thu (PT…) / phiếu chi (PC…) của chi nhánh, ngoài tiền bán hàng.
 * Lọc theo chi nhánh trên header, khoảng ngày, loại phiếu; dòng tổng ở đáy bảng. Chỉ sửa qua nút "Sửa".
 */
export default function Cashbook({ onConfigureAccounts }: { onConfigureAccounts?: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();
  const [from, setFrom] = useState(localToday);
  const [to, setTo] = useState(localToday);
  const [kind, setKind] = useState<VoucherKind | "">("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<CashVoucher[]>([]);
  const [loading, setLoading] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [rules, setRules] = useState<PostingRule[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ row: CashVoucher | null; kind: VoucherKind } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useConfirm([activeId]);
  const branchId = headerBranch?.id ?? null;

  const load = useCallback(async () => {
    if (from && to && from > to) return void toast.warning(t("receipts.search.badRange"));
    setLoading(true);
    try {
      setRows(await cashVouchersApi.list({ branchId: branchId ?? "", from, to }));
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setLoading(false);
    }
  }, [branchId, from, to, t, toast]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    const refresh = () => { void Promise.all([paymentMethodsApi.list(), postingRulesApi.list()])
      .then(([m, r]) => {
        setMethods(m);
        setRules(r);
      })
      .catch((err) => toast.error(errorText(err, t))); };
    refresh();
    window.addEventListener("payment-methods-changed", refresh);
    return () => window.removeEventListener("payment-methods-changed", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return rows.filter(
      (r) => (!kind || r.kind === kind) && (!q || [r.voucherNo, r.partnerName, r.reason, r.note, r.paymentMethodName, r.postingRuleCode].some((s) => s && fold(s).includes(q))),
    );
  }, [rows, kind, query]);
  const active = shown.find((r) => r.id === activeId) ?? null;
  const total = (k: VoucherKind) => shown.filter((r) => r.kind === k).reduce((s, r) => s + Number(r.amount), 0);
  const usable = branches.filter((b) => b.active);
  const workBranch = usable.find((b) => b.id === branchId) ?? usable.find((b) => b.main) ?? usable[0] ?? null;
  const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "";

  const remove = async () => {
    if (!active) return;
    if (!confirm) return setConfirm(true);
    setConfirm(false);
    setBusy(true);
    try {
      await cashVouchersApi.remove(active.id);
      if (active.invoiceId) {
        // Phiếu của hóa đơn mua bán: hóa đơn gốc trở về treo (màn Bán hàng / Hóa đơn treo tải lại).
        window.dispatchEvent(new Event("transactions-changed"));
        toast.success(t("common.deleted", { name: active.voucherNo }), { description: t("cash.invoiceReopened") });
      } else {
        toast.success(t("common.deleted", { name: active.voucherNo }));
      }
      setActiveId(null);
      await load();
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<CashVoucher>[] = [
    {
      key: "source",
      header: t("cash.col.source"),
      width: 110,
      sortValue: (r) => (r.invoiceId ? 0 : 1),
      render: (r) => (r.invoiceId ? <span className="font-medium text-gold-deep">{t("cash.source.invoice")}</span> : <span className="text-stone-600">{t("cash.source.other")}</span>),
    },
    { key: "no", header: t("cash.col.no"), width: 130, sortValue: (r) => r.voucherNo, render: (r) => <span className="font-semibold tracking-wide tabular-nums">{r.voucherNo}</span> },
    { key: "date", header: t("cash.col.date"), width: 180, align: "center", sortValue: (r) => r.voucherDate, render: (r) => <span className="tabular-nums">{fmtTransactionDate(r.voucherDate, r.transactionTime)}</span> },
    {
      key: "kind",
      header: t("cash.col.kind"),
      width: 100,
      align: "center",
      sortValue: (r) => r.kind,
      render: (r) => <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${KIND_TONE[r.kind]}`}>{t(`cash.kind.${r.kind}`)}</span>,
    },
    ...(branchId ? [] : [{ key: "branch", header: t("common.branch"), width: 140, sortValue: (r: CashVoucher) => branchName(r.branchId), render: (r: CashVoucher) => branchName(r.branchId) }]),
    { key: "partner", header: t("cash.col.partner"), width: 180, sortValue: (r) => r.partnerName, render: (r) => r.partnerName ?? "", title: (r) => r.partnerName },
    { key: "reason", header: t("cash.col.reason"), sortValue: (r) => r.reason, render: (r) => <span className="font-medium text-ink">{r.reason}</span>, title: (r) => r.reason },
    { key: "method", header: t("cash.col.method"), width: 150, sortValue: (r) => r.paymentMethodName, render: (r) => r.paymentMethodName },
    { key: "rule", header: t("cash.col.rule"), width: 90, sortValue: (r) => r.postingRuleCode, render: (r) => r.postingRuleCode ?? "" },
    { key: "in", header: t("cash.col.in"), width: 130, align: "right", sortValue: (r) => (r.kind === "RECEIPT" ? Number(r.amount) : null), render: (r) => (r.kind === "RECEIPT" ? <span className="font-semibold text-emerald-700">{fmtMoney(Number(r.amount))}</span> : "") },
    { key: "out", header: t("cash.col.out"), width: 130, align: "right", sortValue: (r) => (r.kind === "PAYMENT" ? Number(r.amount) : null), render: (r) => (r.kind === "PAYMENT" ? <span className="font-semibold text-red-700">{fmtMoney(Number(r.amount))}</span> : "") },
    { key: "note", header: t("common.note"), width: 180, render: (r) => <span className="text-stone-600">{r.note ?? ""}</span>, title: (r) => r.note },
    { key: "employee", header: t("cash.col.employee"), width: 160, sortValue: (r) => r.employeeName, render: (r) => r.employeeName ?? "—" },
    { key: "by", header: t("stockDoc.createdBy"), width: 140, render: (r) => <span className="text-stone-600">{r.createdBy ?? ""}</span>, title: (r) => fmtDateTime(r.createdAt) },
  ];
  const net = total("RECEIPT") - total("PAYMENT");

  const sub = t("cash.count", { count: shown.length });

  return (
    <div className="flex h-full min-h-[560px] min-w-[1000px] flex-col gap-2.5 p-2.5">
      {/* 1 · số tổng của các phiếu đang hiện */}
      <div className="flex shrink-0 items-stretch gap-2.5" aria-busy={loading}>
        <StatTile icon={<ArrowDownLeft size={18} />} label={t("cash.tile.in")} value={loading ? "…" : fmtMoney(total("RECEIPT"))} unit="đ" valueClass="text-emerald-700" />
        <StatTile icon={<ArrowUpRight size={18} />} label={t("cash.tile.out")} value={loading ? "…" : fmtMoney(total("PAYMENT"))} unit="đ" valueClass="text-red-700" />
        <StatTile
          icon={<Scale size={18} />}
          label={t("cash.net")}
          value={loading ? "…" : `${net < 0 ? "−" : ""}${fmtMoney(Math.abs(net))}`}
          unit="đ"
          strong
          valueClass={net >= 0 ? "text-emerald-700" : "text-red-700"}
        />
      </div>

      {/* 2 · hóa đơn mua bán chờ thu chi */}
      <PendingInvoices branchId={branchId} methods={methods} onSettled={load} />

      {/* 3 · sổ phiếu thu chi */}
      <section className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`} aria-busy={busy || loading}>
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
          <ListTitle title={t("cash.list")} />
          <span className="mr-auto" />
          <ToolButton onClick={() => active && setDialog({ row: active, kind: active.kind })} disabled={!active || !!active.invoiceId || busy} title={active?.invoiceId ? t("cash.invoiceLocked") : t("common.edit")}>
            <PencilLine size={16} />
            {t("common.edit")}
          </ToolButton>
          <ToolButton onClick={() => void remove()} disabled={!active || busy} danger={confirm} title={t("common.delete")}>
            <Trash2 size={16} />
            {confirm ? t("common.confirm") : t("common.delete")}
          </ToolButton>
          <AddButton icon={<ArrowDownLeft size={17} strokeWidth={2.4} />} disabled={!workBranch || busy} onClick={() => setDialog({ row: null, kind: "RECEIPT" })}>
            {t("cash.kind.RECEIPT")}
          </AddButton>
          <AddButton icon={<ArrowUpRight size={17} strokeWidth={2.4} />} disabled={!workBranch || busy} onClick={() => setDialog({ row: null, kind: "PAYMENT" })}>
            {t("cash.kind.PAYMENT")}
          </AddButton>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-ivory/40 px-3 py-2">
          <input type="date" aria-label={t("receipts.search.from")} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${box} tabular-nums`} />
          <span className="text-stone-400">–</span>
          <input type="date" aria-label={t("receipts.search.to")} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${box} tabular-nums`} />
          <div role="group" aria-label={t("cash.col.kind")} className="flex rounded-md bg-ivory p-0.5 text-xs font-semibold">
            {(["", "RECEIPT", "PAYMENT"] as const).map((k) => (
              <button
                key={k || "all"}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`rounded px-2.5 py-1 outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${kind === k ? "bg-ink text-paper" : "text-stone-500 hover:text-ink"}`}
              >
                {k ? t(`cash.kind.${k}`) : t("receipts.search.pay.all")}
              </button>
            ))}
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder={t("cash.search")} className="mr-auto ml-2" />
          <ToolButton onClick={() => void load()} disabled={loading} title={t("stock.refresh")}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          </ToolButton>
          {onConfigureAccounts && (
            <ToolButton onClick={onConfigureAccounts} disabled={busy} title={t("cash.accounts.hint")}>
              <Landmark size={16} />
              {t("cash.accounts")}
            </ToolButton>
          )}
        </div>
        <DataTable
          rows={shown}
          columns={columns}
          rowKey={(r) => r.id}
          storageKey="cashVouchers"
          activeId={activeId}
          onActivate={setActiveId}
          footer={
            shown.length
              ? {
                  label: (
                    <span>
                      {sub}
                      <span className="ml-3 font-normal text-stone-500">{t("cash.net")}: </span>
                      <span className={net >= 0 ? "text-emerald-700" : "text-red-700"}>
                        {net < 0 ? "−" : ""}
                        {fmtMoney(Math.abs(net))}
                      </span>
                    </span>
                  ),
                  values: { in: fmtMoney(total("RECEIPT")), out: fmtMoney(total("PAYMENT")) },
                }
              : undefined
          }
          empty={{ icon: <Wallet size={26} />, title: t("cash.empty"), description: t("cash.empty.desc") }}
        />
      </section>

      {dialog && (
        <VoucherDialog
          row={dialog.row}
          kind={dialog.kind}
          branch={dialog.row ? (branches.find((b) => b.id === dialog.row?.branchId) ?? null) : workBranch}
          methods={methods}
          rules={rules}
          onSave={async (input) => {
            const row = dialog.row;
            const saved = row ? await cashVouchersApi.update(row.id, input) : await cashVouchersApi.create(input);
            toast.success(t(row ? "cash.updated" : "cash.saved", { no: saved.voucherNo }), { description: `${fmtMoney(Number(saved.amount))} đ · ${saved.reason}` });
            setDialog(null);
            setActiveId(saved.id);
            await load();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
