import { useCallback, useEffect, useState } from "react";
import { KeyRound, UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Column } from "../../components/ui/DataTable";
import ListPage from "../../components/ui/ListPage";
import PageStatus from "../../components/ui/PageStatus";
import StatusPill from "../../components/ui/StatusPill";
import { textColumn } from "../../components/ui/columns";
import { useToast } from "../../components/ui/Toast";
import ToolButton from "../../components/ui/ToolButton";
import { errorText } from "../branches/lib/errors";
import { fmtDate, fmtDateTime } from "../products/lib/catalog";
import { employeesApi, resetPassword, type Employee } from "./api";
import EmployeeDialog from "./components/EmployeeDialog";
import PasswordDialog from "./components/PasswordDialog";

const TONE = { ACTIVE: "success", LOCKED: "warning", DISABLED: "muted" } as const;

/**
 * "Nhân viên": tài khoản đăng nhập kèm hồ sơ. Tên đăng nhập không đổi sau khi lưu;
 * đổi mật khẩu qua nút "Đặt lại mật khẩu". Không tự khóa / tự xóa tài khoản đang đăng nhập.
 */
export default function Employees() {
  const { t } = useTranslation();
  const toast = useToast();
  const [rows, setRows] = useState<Employee[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [dialog, setDialog] = useState<{ row: Employee | null } | null>(null);
  const [pwFor, setPwFor] = useState<Employee | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await employeesApi.list());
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

  const columns: Column<Employee>[] = [
    {
      key: "username",
      header: t("employees.col.username"),
      width: 150,
      sortValue: (e) => e.username,
      render: (e) => (
        <span className="font-semibold tracking-wide">
          {e.username}
          {e.self && <span className="ml-1.5 rounded bg-gold/20 px-1 text-[10px] font-semibold text-gold-deep">{t("employees.you")}</span>}
        </span>
      ),
      excel: (e) => e.username,
    },
    { key: "name", header: t("employees.col.fullName"), sortValue: (e) => e.fullName, render: (e) => <span className="font-medium text-ink">{e.fullName ?? ""}</span>, title: (e) => e.fullName },
    { key: "phone", header: t("common.phone"), width: 120, sortValue: (e) => e.phone, render: (e) => <span className="tabular-nums">{e.phone ?? ""}</span> },
    textColumn("email", t("common.email"), 190, (e) => e.email),
    { key: "gender", header: t("employees.col.gender"), width: 80, align: "center", sortValue: (e) => e.gender, render: (e) => (e.gender ? t(`employees.gender.${e.gender}`) : "") },
    { key: "birth", header: t("employees.col.birthDate"), width: 100, align: "center", sortValue: (e) => e.birthDate, render: (e) => <span className="tabular-nums">{e.birthDate ? fmtDate(e.birthDate) : ""}</span> },
    {
      key: "status",
      header: t("common.status"),
      width: 130,
      align: "center",
      sortValue: (e) => e.status,
      render: (e) => <StatusPill tone={TONE[e.status]}>{t(`employees.status.${e.status}`)}</StatusPill>,
    },
    {
      key: "login",
      header: t("employees.col.lastLogin"),
      width: 140,
      align: "center",
      sortValue: (e) => (e.lastLoginAt ? Date.parse(e.lastLoginAt) : null),
      render: (e) => <span className="text-stone-500 tabular-nums">{e.lastLoginAt ? fmtDateTime(e.lastLoginAt) : t("employees.never")}</span>,
    },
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
    <div className="flex h-full min-h-[520px] min-w-[1000px] p-2.5">
      <ListPage
        title={t("module.employees")}
        rows={rows}
        columns={columns}
        storageKey="employees"
        icon={<UsersRound size={26} />}
        searchText={(e) => [e.username, e.fullName, e.phone, e.email]}
        searchPlaceholder={t("employees.search")}
        addLabel={t("employees.add")}
        empty={{ title: t("employees.empty") }}
        dimmed={(e) => e.status !== "ACTIVE"}
        onAdd={() => setDialog({ row: null })}
        onEdit={(row) => setDialog({ row })}
        onDelete={async (e) => {
          await employeesApi.remove(e.id);
          await load();
        }}
        canDelete={(e) => !e.self}
        label={(e) => e.fullName || e.username}
        tools={(active) => (
          <ToolButton onClick={() => active && setPwFor(active)} disabled={!active} title={t("employees.resetPassword")}>
            <KeyRound size={16} />
            {t("employees.resetPassword")}
          </ToolButton>
        )}
      />
      {dialog && (
        <EmployeeDialog
          row={dialog.row}
          onSave={async (input) => {
            const row = dialog.row;
            const saved = row ? await employeesApi.update(row.id, input) : await employeesApi.create(input);
            toast.success(t(row ? "common.saved" : "common.added"), { description: `${saved.username} · ${saved.fullName ?? ""}` });
            setDialog(null);
            await load();
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {pwFor && (
        <PasswordDialog
          employee={pwFor}
          onSave={async (password) => {
            await resetPassword(pwFor.id, password);
            toast.success(t("employees.passwordReset"), { description: pwFor.username });
            setPwFor(null);
          }}
          onClose={() => setPwFor(null)}
        />
      )}
    </div>
  );
}
