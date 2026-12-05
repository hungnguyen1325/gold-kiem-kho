import { useCallback, useEffect, useMemo, useState } from "react";
import { Banknote, CreditCard, Landmark } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Column } from "../../components/ui/DataTable";
import ListPage from "../../components/ui/ListPage";
import PageStatus from "../../components/ui/PageStatus";
import { statusColumn, textColumn } from "../../components/ui/columns";
import { useToast } from "../../components/ui/Toast";
import { errorText } from "../branches/lib/errors";
import { paymentMethodsApi, postingRulesApi } from "./actions/finance";
import PaymentMethodDialog from "./components/PaymentMethodDialog";
import type { PaymentMethod, PostingRule } from "./lib/types";

/**
 * Quản trị · "Hình thức thanh toán": tiền mặt và các tài khoản ngân hàng nhận chuyển khoản,
 * mỗi hình thức gắn một định khoản tự động. Tài khoản ngân hàng hiện ở ô chuyển khoản của hóa đơn.
 */
export default function PaymentMethods() {
  const { t } = useTranslation();
  const toast = useToast();
  const [tab, setTab] = useState<"banks" | "methods">("banks");
  const [rows, setRows] = useState<PaymentMethod[]>([]);
  const [rules, setRules] = useState<PostingRule[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [dialog, setDialog] = useState<{ row: PaymentMethod | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, r] = await Promise.all([paymentMethodsApi.list(), postingRulesApi.list()]);
      setRows([...m].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code)));
      setRules(r);
      setStatus("ready");
    } catch (err) {
      setLoadError(errorText(err, t));
      setStatus((s) => (s === "ready" ? s : "error"));
      toast.error(errorText(err, t));
    }
  }, [t, toast]);
  useEffect(() => {
    void load();
  }, [load]);

  const ruleName = useMemo(() => new Map(rules.map((r) => [r.id, r.name])), [rules]);

  const columns: Column<PaymentMethod>[] = [
    { key: "code", header: t("common.code"), width: 100, sortValue: (m) => m.code, render: (m) => <span className="font-semibold tracking-wide">{m.code}</span> },
    { key: "name", header: t("payMethod.col.name"), sortValue: (m) => m.name, render: (m) => <span className="font-medium text-ink">{m.name}</span>, title: (m) => m.name },
    {
      key: "kind",
      header: t("payMethod.col.kind"),
      width: 130,
      sortValue: (m) => m.kind,
      render: (m) => (
        <span className="flex items-center gap-1.5">
          {m.kind === "CASH" ? <Banknote size={15} className="text-emerald-600" /> : <Landmark size={15} className="text-sky-600" />}
          {t(`payMethod.kind.${m.kind}`)}
        </span>
      ),
    },
    textColumn("bank", t("payMethod.col.bank"), 150, (m) => m.bankName),
    { key: "account", header: t("payMethod.col.accountNumber"), width: 160, sortValue: (m) => m.accountNumber, render: (m) => <span className="tabular-nums">{m.accountNumber ?? ""}</span> },
    textColumn("holder", t("payMethod.col.holder"), 180, (m) => m.accountHolder),
    {
      key: "rule",
      header: t("payMethod.col.rule"),
      width: 200,
      sortValue: (m) => m.postingRuleCode,
      render: (m) => (m.postingRuleId ? <span>{m.postingRuleCode} <span className="text-stone-500">· {ruleName.get(m.postingRuleId)}</span></span> : ""),
    },
    statusColumn(t),
  ];

  if (status !== "ready") {
    return (
      <PageStatus
        status={status}
        error={loadError}
        onRetry={() => {
          setStatus("loading");
          void load();
        }}
      />
    );
  }

  return (
    <div className="flex h-full min-h-[520px] min-w-[1000px] flex-col gap-3 p-2.5">
      <div className="flex shrink-0 gap-2">
        <button type="button" onClick={() => setTab("banks")} className={`rounded-lg border border-line px-4 py-2 text-sm font-semibold ${tab === "banks" ? "bg-ink text-white" : "bg-paper text-ink"}`}>Tài khoản ngân hàng</button>
        <button type="button" onClick={() => setTab("methods")} className={`rounded-lg border border-line px-4 py-2 text-sm font-semibold ${tab === "methods" ? "bg-ink text-white" : "bg-paper text-ink"}`}>Hình thức thanh toán</button>
      </div>
      <div className="flex min-h-0 flex-1">
      <ListPage
        key={tab}
        title={tab === "banks" ? "Tài khoản ngân hàng" : t("module.paymentMethods")}
        rows={rows.filter(m => tab === "banks" ? m.kind === "BANK" && (!!m.bankName || !!m.accountNumber) : m.kind === "CASH" || (!m.bankName && !m.accountNumber))}
        columns={columns}
        storageKey="paymentMethods"
        icon={<CreditCard size={26} />}
        searchText={(m) => [m.code, m.name, m.bankName, m.accountNumber, m.accountHolder, m.postingRuleCode]}
        searchPlaceholder={t("payMethod.search")}
        addLabel={tab === "banks" ? "Thêm tài khoản ngân hàng" : t("payMethod.add")}
        empty={{ title: tab === "banks" ? "Chưa có tài khoản ngân hàng" : t("payMethod.empty"), description: tab === "banks" ? "Thêm tài khoản Techcombank, Vietcombank, MB… với số tài khoản và chủ tài khoản của cửa hàng." : undefined }}
        dimmed={(m) => !m.active}
        onAdd={() => setDialog({ row: null })}
        onEdit={(row) => setDialog({ row })}
        onDelete={async (m) => {
          await paymentMethodsApi.remove(m.id);
          window.dispatchEvent(new Event("payment-methods-changed"));
          await load();
        }}
        label={(m) => m.name}
      />
      </div>
      {dialog && (
        <PaymentMethodDialog
          bankOnly={tab === "banks"}
          row={dialog.row}
          rules={rules}
          onSave={async (input) => {
            const row = dialog.row;
            const saved = row ? await paymentMethodsApi.update(row.id, input) : await paymentMethodsApi.create(input);
            window.dispatchEvent(new Event("payment-methods-changed"));
            toast.success(t(row ? "common.saved" : "common.added"), { description: `${saved.code} · ${saved.name}` });
            setDialog(null);
            await load();
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}
