import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, PanelLeftOpen, PencilLine, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import ToolButton from "../../components/ui/ToolButton";
import { useToast } from "../../components/ui/Toast";
import { fetchBranches } from "../branches/actions/branches";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import type { Branch } from "../branches/lib/types";
import { fold } from "../products/lib/catalog";
import { card } from "../sales/components/ui";
import { createWarehouseGroup, deleteWarehouseGroup, fetchWarehouseGroups, updateWarehouseGroup } from "./actions/warehouseGroups";
import { createWarehouse, deleteWarehouse, fetchWarehouses, updateWarehouse } from "./actions/warehouses";
import WarehouseDialog from "./components/WarehouseDialog";
import WarehouseGroupDialog from "./components/WarehouseGroupDialog";
import WarehouseTable from "./components/WarehouseTable";
import WarehouseTree from "./components/WarehouseTree";
import type { Warehouse, WarehouseGroup, WarehouseGroupInput, WarehouseInput } from "./lib/types";

/**
 * Kho, quầy (cùng bố cục Quản trị chi nhánh). Chỉ sửa qua nút "Sửa", bấm vào dòng chỉ để chọn.
 *   ┌ Nhóm kho ──┐ ┌ CN1 › Quầy vàng  [🔍 tìm kiếm] ──────────────── [Sửa] [Xóa] [+ Thêm kho] ┐
 *   │ Tất cả kho │ │ bảng kho                                                               │
 *   │ nhóm…      │ │                                                                        │
 *   └ + ✎ 🗑 ────┘ └────────────────────────────────────────────────────────────────────────┘
 * Nhóm kho dùng chung cho mọi chi nhánh; kho thuộc riêng chi nhánh: bảng lọc theo chi nhánh đang chọn trên header
 * ("Tất cả chi nhánh" = kho của mọi chi nhánh) và theo nhóm đang chọn trên cây.
 */
export default function Warehouses() {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch } = useBranch();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [groups, setGroups] = useState<WarehouseGroup[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ warehouse: Warehouse | null } | null>(null);
  const [groupDialog, setGroupDialog] = useState<{ group: WarehouseGroup | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Đã tải được lần nào chưa: lần đầu lỗi thì hiện màn lỗi, các lần sau chỉ báo bằng toast.
  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const [b, g, w] = await Promise.all([fetchBranches(), fetchWarehouseGroups(), fetchWarehouses()]);
      setBranches(b);
      setGroups(g);
      setWarehouses(w);
      loaded.current = true;
      setStatus("ready");
    } catch (err) {
      if (loaded.current) {
        toast.error(errorText(err, t));
      } else {
        setLoadError(errorText(err, t));
        setStatus("error");
      }
    }
  }, [t, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Chi nhánh đang chọn trên header; null = tất cả chi nhánh. */
  const headerId = headerBranch?.id ?? null;

  // Nhóm đang chọn bị xóa (ở máy khác): về "Tất cả kho".
  useEffect(() => {
    if (groupId && status === "ready" && !groups.some((g) => g.id === groupId)) setGroupId(null);
  }, [groups, groupId, status]);
  useEffect(() => setConfirmDelete(false), [activeId, checked]);
  // Đổi chi nhánh / nhóm / từ khóa thì bỏ các dòng đã tích.
  useEffect(() => setChecked(new Set()), [headerId, groupId, query]);
  useEffect(() => {
    if (!confirmDelete) return;
    const id = setTimeout(() => setConfirmDelete(false), 3500);
    return () => clearTimeout(id);
  }, [confirmDelete]);

  const branchName = useCallback((id: string) => branches.find((b) => b.id === id)?.name ?? "", [branches]);
  const groupName = useCallback((id: string | null) => groups.find((g) => g.id === id)?.name ?? "", [groups]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return warehouses.filter(
      (w) =>
        (!headerId || w.branchId === headerId) &&
        (!groupId || w.groupId === groupId) &&
        (!q || [w.code, w.name, w.address, w.description, branchName(w.branchId), groupName(w.groupId)].some((s) => s && fold(s).includes(q))),
    );
  }, [warehouses, headerId, groupId, query, branchName, groupName]);

  const active = warehouses.find((w) => w.id === activeId) ?? null;
  // Dòng đã tích còn đang hiện: nút Xóa áp dụng cho các dòng này, không tích dòng nào thì cho dòng đang chọn.
  const picked = rows.filter((w) => checked.has(w.id));
  const toDelete = picked.length ? picked : active ? [active] : [];
  const canAdd = branches.some((b) => b.active);

  /** Chi nhánh gợi ý cho kho mới: chi nhánh trên header, chi nhánh chính, chi nhánh đầu tiên. */
  const suggestBranch = () => {
    const usable = branches.filter((b) => b.active);
    return usable.find((b) => b.id === headerId)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? null;
  };

  /** Chạy một thao tác gọi API: báo lỗi bằng toast; trả về thành công hay không. */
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

  // ----- nhóm kho -----
  const saveGroup = async (input: WarehouseGroupInput) => {
    const editing = groupDialog?.group;
    const saved = editing ? await updateWarehouseGroup(editing.id, input) : await createWarehouseGroup(input);
    toast.success(t(editing ? "warehouses.groups.saved" : "warehouses.groups.added", { name: saved.name }));
    setGroupDialog(null);
    setGroupId(saved.id);
    await load();
  };
  const removeGroup = (id: string) => run(() => deleteWarehouseGroup(id), t("warehouses.groups.deleted"));

  // ----- kho -----
  const saveWarehouse = async (input: WarehouseInput) => {
    const editing = dialog?.warehouse;
    const saved = editing ? await updateWarehouse(editing.id, input) : await createWarehouse(input);
    toast.success(t(editing ? "warehouses.saved" : "warehouses.added"), { description: `${saved.code} · ${saved.name}` });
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
        for (const w of items) await deleteWarehouse(w.id); // lần lượt: lỗi ở kho nào thì dừng ở đó
      },
      items.length === 1 ? t("warehouses.deleted", { name: items[0].name }) : t("warehouses.deletedMany", { count: items.length }),
    );
    if (!done) await load(); // một phần có thể đã xóa trước khi lỗi
    setChecked(new Set());
    if (activeId && items.some((w) => w.id === activeId)) setActiveId(null);
  };

  const newBranchId = dialog && !dialog.warehouse ? suggestBranch() : null;
  const groupLabel = groupId ? groupName(groupId) : t("warehouses.all");
  const title = headerBranch ? [headerBranch.name, groupLabel] : [groupLabel];

  if (status !== "ready") {
    return (
      <div className="flex h-full items-center justify-center p-6">
        {status === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-stone-500">
            <Loader2 size={18} className="animate-spin text-gold-deep" />
            {t("warehouses.loading")}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="font-semibold text-ink">{t("warehouses.loadError")}</p>
            <p className="text-sm text-stone-500">{loadError}</p>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                void load();
              }}
              className="flex h-9 items-center gap-2 rounded-md border border-line bg-white px-3.5 text-sm font-medium text-ink hover:border-gold"
            >
              <RefreshCw size={15} />
              {t("warehouses.retry")}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[560px] min-w-[1080px] gap-2.5 p-2.5">
      {treeOpen ? (
        <WarehouseTree
          groups={groups}
          selected={groupId}
          onSelect={setGroupId}
          onAdd={() => setGroupDialog({ group: null })}
          onEdit={(g) => setGroupDialog({ group: g })}
          onDelete={removeGroup}
          onHide={() => setTreeOpen(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setTreeOpen(true)}
          title={t("warehouses.tree.show")}
          aria-label={t("warehouses.tree.show")}
          className={`${card} flex w-10 shrink-0 flex-col items-center gap-3 py-3 text-stone-500 hover:text-ink`}
        >
          <PanelLeftOpen size={17} />
          <span className="text-xs font-semibold tracking-wide [writing-mode:vertical-rl]">{t("warehouses.tree")}</span>
        </button>
      )}

      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
          <div className="max-w-[340px] min-w-0 shrink">
            <h1 className="flex min-w-0 items-baseline gap-1.5 text-[15px] font-semibold text-ink">
              {title.map((s, i) => (
                <span key={i} title={s} className={`truncate ${i < title.length - 1 ? "font-normal text-stone-500" : ""}`}>
                  {s}
                  {i < title.length - 1 && <span className="ml-1.5 text-stone-300">›</span>}
                </span>
              ))}
            </h1>
            <p className="flex items-center gap-1.5 text-xs whitespace-nowrap text-stone-500">
              {t("warehouses.subtitle", { count: rows.length })}
              {picked.length > 0 && (
                <>
                  <span className="text-stone-300">·</span>
                  <span className="font-semibold text-ink">{t("warehouses.picked", { count: picked.length })}</span>
                  <button type="button" onClick={() => setChecked(new Set())} className="underline underline-offset-2 hover:text-ink">
                    {t("warehouses.unpick")}
                  </button>
                </>
              )}
            </p>
          </div>

          <label className="mr-auto ml-4 flex h-9 max-w-[340px] min-w-[120px] flex-1 items-center gap-2 rounded-md border border-line bg-white px-2.5 transition-colors focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30 hover:border-stone-300">
            <Search size={16} className="shrink-0 text-stone-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              placeholder={t("warehouses.search")}
              aria-label={t("warehouses.search")}
              spellCheck={false}
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-stone-400"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label={t("warehouses.search.clear")} className="rounded p-0.5 text-stone-400 hover:text-ink">
                <X size={14} />
              </button>
            )}
          </label>

          <ToolButton onClick={() => active && setDialog({ warehouse: active })} disabled={!active || busy} title={t("warehouses.edit")}>
            <PencilLine size={16} />
            {t("warehouses.edit")}
          </ToolButton>
          <ToolButton
            onClick={() => void remove()}
            disabled={!toDelete.length || busy}
            danger={confirmDelete}
            title={t("warehouses.delete")}
          >
            <Trash2 size={16} />
            {confirmDelete ? t("warehouses.confirm") : t("warehouses.delete")}
            {picked.length > 0 && <span className="text-xs tabular-nums opacity-80">({picked.length})</span>}
          </ToolButton>
          <button
            type="button"
            onClick={() => setDialog({ warehouse: null })}
            disabled={busy || !canAdd}
            title={canAdd ? undefined : t("warehouses.noBranch.desc")}
            className="ml-1 flex h-9 items-center gap-1.5 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-gold/50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Plus size={17} strokeWidth={2.4} />
            {t("warehouses.add")}
          </button>
        </div>

        <WarehouseTable
          rows={rows}
          branches={branches}
          groups={groups}
          activeId={activeId}
          onActivate={setActiveId}
          noBranch={branches.length === 0}
          checked={checked}
          onCheck={(id) =>
            setChecked((c) => {
              const n = new Set(c);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              return n;
            })
          }
          onCheckAll={(on) => setChecked(on ? new Set(rows.map((w) => w.id)) : new Set())}
        />
      </section>

      {dialog && (
        <WarehouseDialog
          branches={branches}
          groups={groups}
          warehouse={dialog.warehouse}
          defaultBranchId={newBranchId}
          defaultGroupId={groupId}
          onSave={saveWarehouse}
          onClose={() => setDialog(null)}
        />
      )}
      {groupDialog && <WarehouseGroupDialog group={groupDialog.group} onSave={saveGroup} onClose={() => setGroupDialog(null)} />}
    </div>
  );
}
