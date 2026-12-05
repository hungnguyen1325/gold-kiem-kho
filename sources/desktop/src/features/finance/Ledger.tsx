import { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Check, ListTree, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Column } from "../../components/ui/DataTable";
import ListPage from "../../components/ui/ListPage";
import PageStatus from "../../components/ui/PageStatus";
import { statusColumn, textColumn } from "../../components/ui/columns";
import { useToast } from "../../components/ui/Toast";
import { errorText } from "../branches/lib/errors";
import { ledgerAccountsApi, postingRulesApi } from "./actions/finance";
import AccountDialog from "./components/AccountDialog";
import RuleDialog from "./components/RuleDialog";
import type { LedgerAccount, PostingRule } from "./lib/types";

type Tab = "accounts" | "rules";

/** Tài khoản theo cây: cha trước con, xếp theo số hiệu; `depth` để thụt lề. */
export function accountTree(accounts: LedgerAccount[]): (LedgerAccount & { depth: number })[] {
  const byParent = new Map<string | null, LedgerAccount[]>();
  const ids = new Set(accounts.map((a) => a.id));
  for (const a of accounts) {
    const key = a.parentId && ids.has(a.parentId) ? a.parentId : null;
    byParent.set(key, [...(byParent.get(key) ?? []), a]);
  }
  const out: (LedgerAccount & { depth: number })[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const a of (byParent.get(parent) ?? []).sort((x, y) => x.code.localeCompare(y.code, "vi", { numeric: true }))) {
      out.push({ ...a, depth });
      walk(a.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

const tick = (on: boolean) => (on ? <Check size={15} className="mx-auto text-emerald-600" /> : null);

/**
 * "Tài khoản kế toán": hệ thống tài khoản (cây) và định khoản tự động.
 * Định khoản đánh dấu "bán" / "mua" hiện ở ô HT bán / HT mua của hóa đơn (mặc định BTS / MTS).
 */
export default function Ledger() {
  const { t } = useTranslation();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("accounts");
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [rules, setRules] = useState<PostingRule[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [accountDialog, setAccountDialog] = useState<{ row: LedgerAccount | null } | null>(null);
  const [ruleDialog, setRuleDialog] = useState<{ row: PostingRule | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, r] = await Promise.all([ledgerAccountsApi.list(), postingRulesApi.list()]);
      setAccounts(a);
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

  const tree = useMemo(() => accountTree(accounts), [accounts]);
  const code = useMemo(() => new Map(accounts.map((a) => [a.id, a.code])), [accounts]);

  const accountCols: Column<LedgerAccount & { depth: number }>[] = [
    {
      key: "code",
      header: t("ledger.col.code"),
      width: 150,
      render: (a) => (
        <span className="font-semibold tracking-wide tabular-nums" style={{ paddingLeft: a.depth * 16 }}>
          {a.depth > 0 && <span className="mr-1 text-stone-300">└</span>}
          {a.code}
        </span>
      ),
      excel: (a) => a.code,
    },
    { key: "name", header: t("ledger.col.name"), render: (a) => <span className={a.depth === 0 ? "font-semibold text-ink" : ""}>{a.name}</span>, title: (a) => a.name },
    textColumn("parent", t("ledger.col.parent"), 110, (a) => (a.parentId ? code.get(a.parentId) : "")),
    { key: "ledger", header: t("ledger.col.ledger"), width: 90, align: "center", sortValue: (a) => a.ledger, render: (a) => tick(a.ledger), excel: (a) => (a.ledger ? "x" : "") },
    { key: "debt", header: t("ledger.col.debt"), width: 90, align: "center", sortValue: (a) => a.debt, render: (a) => tick(a.debt), excel: (a) => (a.debt ? "x" : "") },
    statusColumn(t),
    textColumn("note", t("common.note"), 220, (a) => a.note),
  ];

  const ruleCols: Column<PostingRule>[] = [
    { key: "code", header: t("ledger.rule.code"), width: 110, sortValue: (r) => r.code, render: (r) => <span className="font-semibold tracking-wide">{r.code}</span> },
    { key: "name", header: t("ledger.rule.name"), sortValue: (r) => r.name, render: (r) => r.name, title: (r) => r.name },
    { key: "account", header: t("ledger.rule.account"), width: 130, sortValue: (r) => r.accountCode, render: (r) => <span className="tabular-nums">{r.accountCode ?? ""}</span> },
    statusColumn(t),
    textColumn("note", t("common.note"), 220, (r) => r.note),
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

  const tabs = (
    <div role="tablist" className="flex shrink-0 gap-1 border-b border-line bg-ivory/40 px-3 pt-2">
      {(
        [
          ["accounts", ListTree, t("ledger.tab.accounts"), accounts.length],
          ["rules", Workflow, t("ledger.tab.rules"), rules.length],
        ] as const
      ).map(([id, Icon, label, count]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={tab === id}
          onClick={() => setTab(id)}
          className={`-mb-px flex items-center gap-2 rounded-t-md border px-3.5 py-1.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${
            tab === id ? "border-line border-b-paper bg-paper text-ink" : "border-transparent text-stone-500 hover:text-ink"
          }`}
        >
          <Icon size={15} className={tab === id ? "text-gold-deep" : ""} />
          {label}
          <span className="rounded-full bg-ivory px-1.5 text-[11px] text-stone-500 tabular-nums">{count}</span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex h-full min-h-[560px] min-w-[1000px] p-2.5">
      {tab === "accounts" ? (
        <ListPage
          key="accounts"
          head={tabs}
          title={t("ledger.tab.accounts")}
          rows={tree}
          columns={accountCols}
          storageKey="ledgerAccounts"
          icon={<BookOpenCheck size={26} />}
          searchText={(a) => [a.code, a.name, a.note]}
          searchPlaceholder={t("ledger.search")}
          addLabel={t("ledger.add")}
          empty={{ title: t("ledger.empty") }}
          dimmed={(a) => !a.active}
          onAdd={() => setAccountDialog({ row: null })}
          onEdit={(row) => setAccountDialog({ row })}
          onDelete={async (a) => {
            await ledgerAccountsApi.remove(a.id);
            await load();
          }}
          label={(a) => `${a.code} · ${a.name}`}
        />
      ) : (
        <ListPage
          key="rules"
          head={tabs}
          title={t("ledger.tab.rules")}
          rows={rules}
          columns={ruleCols}
          storageKey="postingRules"
          icon={<Workflow size={26} />}
          searchText={(r) => [r.code, r.name, r.accountCode, r.note]}
          searchPlaceholder={t("ledger.rule.search")}
          addLabel={t("ledger.rule.add")}
          empty={{ title: t("ledger.rule.empty") }}
          dimmed={(r) => !r.active}
          onAdd={() => setRuleDialog({ row: null })}
          onEdit={(row) => setRuleDialog({ row })}
          onDelete={async (r) => {
            await postingRulesApi.remove(r.id);
            await load();
          }}
          label={(r) => `${r.code} · ${r.name}`}
        />
      )}

      {accountDialog && (
        <AccountDialog
          row={accountDialog.row}
          accounts={accounts}
          onSave={async (input) => {
            const row = accountDialog.row;
            const saved = row ? await ledgerAccountsApi.update(row.id, input) : await ledgerAccountsApi.create(input);
            toast.success(t(row ? "common.saved" : "common.added"), { description: `${saved.code} · ${saved.name}` });
            setAccountDialog(null);
            await load();
          }}
          onClose={() => setAccountDialog(null)}
        />
      )}
      {ruleDialog && (
        <RuleDialog
          row={ruleDialog.row}
          accounts={accounts}
          onSave={async (input) => {
            const row = ruleDialog.row;
            const saved = row ? await postingRulesApi.update(row.id, input) : await postingRulesApi.create(input);
            toast.success(t(row ? "common.saved" : "common.added"), { description: `${saved.code} · ${saved.name}` });
            setRuleDialog(null);
            await load();
          }}
          onClose={() => setRuleDialog(null)}
        />
      )}
    </div>
  );
}
