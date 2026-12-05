import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PencilLine, Trash2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import AddButton from "../../components/ui/AddButton";
import CodeGroupDialog from "../../components/ui/CodeGroupDialog";
import DataTable, { type Column } from "../../components/ui/DataTable";
import ExportMenu from "../../components/ui/ExportMenu";
import FlatGroupTree from "../../components/ui/FlatGroupTree";
import ListTitle from "../../components/ui/ListTitle";
import PageStatus from "../../components/ui/PageStatus";
import SearchBox from "../../components/ui/SearchBox";
import { exportTable } from "../../components/ui/tableExcel";
import ToolButton from "../../components/ui/ToolButton";
import TreeToggle from "../../components/ui/TreeToggle";
import { useToast } from "../../components/ui/Toast";
import useConfirm from "../../components/ui/useConfirm";
import type { Crud } from "../../libs/api";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import type { Branch } from "../branches/lib/types";
import { fold } from "../products/lib/catalog";
import { card } from "../sales/components/ui";
import type { PartnerGroup, PartnerGroupInput, PartnerRow } from "./lib/types";

export interface PartnerDialogProps<T, I> {
  /** null = thêm mới. */
  row: T | null;
  branches: Branch[];
  groups: PartnerGroup[];
  /** Chi nhánh (trên header) / nhóm (trên cây) gợi ý khi thêm mới. */
  defaultBranchId: string | null;
  defaultGroupId: string | null;
  /** Gọi API; lỗi thì ném ra để form hiện thông báo. */
  onSave: (input: I) => Promise<void>;
  onClose: () => void;
}

interface PartnerPageProps<T extends PartnerRow, I> {
  /** Tiền tố khóa i18n và khóa lưu độ rộng cột. */
  kind: "customers" | "suppliers";
  api: Crud<T, I>;
  groupApi: Crud<PartnerGroup, PartnerGroupInput>;
  icon: LucideIcon;
  /** Tên hiển thị của một dòng (thông báo đã xóa…). */
  label: (row: T) => string;
  /** Các ô được tìm theo từ khóa (ngoài chi nhánh, nhóm). */
  searchText: (row: T) => (string | null)[];
  columns: (ctx: { branches: Branch[]; groups: PartnerGroup[] }) => Column<T>[];
  Dialog: (props: PartnerDialogProps<T, I>) => ReactNode;
}

/**
 * Trang danh mục đối tác (khách hàng, nhà cung cấp), cùng bố cục Kho, quầy. Chỉ sửa qua nút "Sửa".
 * Nhóm dùng chung mọi chi nhánh; dữ liệu thuộc riêng chi nhánh: bảng lọc theo chi nhánh trên header và nhóm trên cây.
 */
export default function PartnerPage<T extends PartnerRow, I>({ kind, api, groupApi, icon: Icon, label, searchText, columns, Dialog }: PartnerPageProps<T, I>) {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();

  const [groups, setGroups] = useState<PartnerGroup[]>([]);
  const [rowsAll, setRowsAll] = useState<T[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ row: T | null } | null>(null);
  const [groupDialog, setGroupDialog] = useState<{ group: PartnerGroup | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const [g, r] = await Promise.all([groupApi.list(), api.list()]);
      setGroups(g);
      setRowsAll(r);
      loaded.current = true;
      setStatus("ready");
    } catch (err) {
      if (loaded.current) toast.error(errorText(err, t));
      else {
        setLoadError(errorText(err, t));
        setStatus("error");
      }
    }
  }, [api, groupApi, t, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const headerId = headerBranch?.id ?? null;
  const [confirmDelete, setConfirmDelete] = useConfirm([activeId, checked]);

  useEffect(() => {
    if (groupId && status === "ready" && !groups.some((g) => g.id === groupId)) setGroupId(null);
  }, [groups, groupId, status]);
  useEffect(() => setChecked(new Set()), [headerId, groupId, query]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    const branchName = (id: string) => branches.find((b) => b.id === id)?.name ?? "";
    const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? "";
    return rowsAll.filter(
      (r) =>
        (!headerId || r.branchId === headerId) &&
        (!groupId || r.groupId === groupId) &&
        (!q || [...searchText(r), r.code, branchName(r.branchId), groupName(r.groupId)].some((s) => s && fold(s).includes(q))),
    );
  }, [rowsAll, headerId, groupId, query, branches, groups, searchText]);

  const active = rowsAll.find((r) => r.id === activeId) ?? null;
  const picked = rows.filter((r) => checked.has(r.id));
  // Xuất "toàn bộ": mọi dòng của chi nhánh đang chọn trên header (bỏ qua nhóm và từ khóa).
  const all = rowsAll.filter((r) => !headerId || r.branchId === headerId);
  const toDelete = picked.length ? picked : active ? [active] : [];
  const usable = branches.filter((b) => b.active);
  const suggestBranch = usable.find((b) => b.id === headerId)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? null;

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) toast.success(success);
      await load();
      return true;
    } catch (err) {
      toast.error(errorText(err, t));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveGroup = async (input: PartnerGroupInput) => {
    const editing = groupDialog?.group;
    const saved = editing ? await groupApi.update(editing.id, input) : await groupApi.create(input);
    toast.success(t(editing ? "common.groups.saved" : "common.groups.added", { name: saved.name }));
    setGroupDialog(null);
    setGroupId(saved.id);
    await load();
  };

  const save = async (input: I) => {
    const editing = dialog?.row;
    const saved = editing ? await api.update(editing.id, input) : await api.create(input);
    toast.success(t(editing ? "common.saved" : "common.added"), { description: `${saved.code} · ${label(saved)}` });
    setDialog(null);
    setActiveId(saved.id);
    await load();
  };

  const remove = async () => {
    if (!toDelete.length) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    const items = toDelete;
    const done = await run(
      async () => {
        for (const r of items) await api.remove(r.id);
      },
      items.length === 1 ? t("common.deleted", { name: label(items[0]) }) : t("common.deletedMany", { count: items.length }),
    );
    if (!done) await load();
    setChecked(new Set());
    if (activeId && items.some((r) => r.id === activeId)) setActiveId(null);
  };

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

  const allColumns = columns({ branches, groups });

  return (
    <div className="flex h-full min-h-[560px] min-w-[1080px] gap-2.5 p-2.5">
      {treeOpen ? (
        <FlatGroupTree
          title={t(`${kind}.tree`)}
          allLabel={t(`${kind}.all`)}
          allIcon={<Icon size={16} />}
          addTitle={t("common.groups.addTitle")}
          groups={groups}
          selected={groupId}
          onSelect={setGroupId}
          onAdd={() => setGroupDialog({ group: null })}
          onEdit={(g) => setGroupDialog({ group: g })}
          onDelete={(id) => run(() => groupApi.remove(id), t("common.groups.deleted"))}
          onHide={() => setTreeOpen(false)}
        />
      ) : (
        <TreeToggle label={t(`${kind}.tree`)} onShow={() => setTreeOpen(true)} />
      )}

      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
          <ListTitle
            title={t(`${kind}.list`)}
            picked={picked.length}
            onUnpick={() => setChecked(new Set())}
          />
          <SearchBox value={query} onChange={setQuery} placeholder={t(`${kind}.search`)} className="mr-auto ml-4" />
          <ExportMenu checked={picked.length} total={all.length} onExport={(scope) => exportTable(t(`${kind}.list`), allColumns, scope === "checked" ? picked : all)} />
          <ToolButton onClick={() => active && setDialog({ row: active })} disabled={!active || busy} title={t("common.edit")}>
            <PencilLine size={16} />
            {t("common.edit")}
          </ToolButton>
          <ToolButton onClick={() => void remove()} disabled={!toDelete.length || busy} danger={confirmDelete} title={t("common.delete")}>
            <Trash2 size={16} />
            {confirmDelete ? t("common.confirm") : t("common.delete")}
            {picked.length > 0 && <span className="text-xs tabular-nums opacity-80">({picked.length})</span>}
          </ToolButton>
          <AddButton onClick={() => setDialog({ row: null })} disabled={busy || !usable.length} title={usable.length ? undefined : t("common.noBranch.desc")}>
            {t(`${kind}.add`)}
          </AddButton>
        </div>

        <DataTable
          rows={rows}
          columns={allColumns}
          rowKey={(r) => r.id}
          storageKey={kind}
          activeId={activeId}
          onActivate={setActiveId}
          dimmed={(r) => !r.active}
          selection={{
            checked,
            onToggle: (id) =>
              setChecked((c) => {
                const n = new Set(c);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              }),
            onToggleAll: (on) => setChecked(on ? new Set(rows.map((r) => r.id)) : new Set()),
            label: (r) => r.code,
            allLabel: t("common.checkAll"),
          }}
          empty={
            branches.length === 0
              ? { icon: <Icon size={26} />, title: t("common.noBranch"), description: t("common.noBranch.desc") }
              : { icon: <Icon size={26} />, title: t(`${kind}.empty`), description: t(`${kind}.empty.desc`) }
          }
        />
      </section>

      {dialog && (
        <Dialog
          row={dialog.row}
          branches={branches}
          groups={groups}
          defaultBranchId={suggestBranch}
          defaultGroupId={groupId}
          onSave={save}
          onClose={() => setDialog(null)}
        />
      )}
      {groupDialog && (
        <CodeGroupDialog
          group={groupDialog.group}
          newTitle={t(`${kind}.groups.new`)}
          editTitle={t(`${kind}.groups.edit`, { code: groupDialog.group?.code ?? "" })}
          onSave={saveGroup}
          onClose={() => setGroupDialog(null)}
        />
      )}
    </div>
  );
}
