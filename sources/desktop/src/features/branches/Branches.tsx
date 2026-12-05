import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, PanelLeftOpen, PencilLine, Plus, RefreshCw, Search, Star, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import ToolButton from "../../components/ui/ToolButton";
import { useToast } from "../../components/ui/Toast";
import { fold } from "../products/lib/catalog";
import { card } from "../sales/components/ui";
import { createBranchGroup, deleteBranchGroup, fetchBranchGroups, renameBranchGroup } from "./actions/branchGroups";
import { createBranch, deleteBranch, fetchBranches, setMainBranch, updateBranch } from "./actions/branches";
import BranchDialog from "./components/BranchDialog";
import BranchGroupTree from "./components/BranchGroupTree";
import BranchTable from "./components/BranchTable";
import { useBranch } from "./lib/BranchProvider";
import { errorText } from "./lib/errors";
import { groupPath, subtree } from "./lib/tree";
import type { Branch, BranchGroup, BranchInput } from "./lib/types";

/**
 * Quản trị chi nhánh (cùng bố cục Danh mục hàng hóa). Chỉ sửa qua nút "Sửa", bấm vào dòng chỉ để chọn.
 *   ┌ Nhóm chi nhánh ┐ ┌ Miền Nam › TP.HCM  [🔍 tìm kiếm] ──── [Sửa] [Đặt làm chính] [Xóa] [+ Thêm chi nhánh] ┐
 *   │  cây nhóm      │ │ bảng chi nhánh                                                                        │
 *   └ + ✎ 🗑 ────────┘ └───────────────────────────────────────────────────────────────────────────────────────┘
 */
export default function Branches() {
  const { t } = useTranslation();
  const toast = useToast();
  const { reload: reloadPicker } = useBranch();

  const [groups, setGroups] = useState<BranchGroup[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [groupId, setGroupId] = useState<string | null>(null);
  const [treeOpen, setTreeOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<{ branch: Branch | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Đã tải được lần nào chưa: lần đầu lỗi thì hiện màn lỗi, các lần sau chỉ báo bằng toast.
  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const [g, b] = await Promise.all([fetchBranchGroups(), fetchBranches()]);
      setGroups(g);
      setBranches(b);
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

  /** Sau mỗi thay đổi: tải lại trang này và bộ chọn chi nhánh trên header. */
  const refresh = async () => {
    await load();
    void reloadPicker();
  };

  // Nhóm đang chọn bị xóa (ở máy khác): về "Tất cả".
  useEffect(() => {
    if (groupId && status === "ready" && !groups.some((g) => g.id === groupId)) setGroupId(null);
  }, [groups, groupId, status]);
  useEffect(() => setConfirmDelete(false), [activeId, checked]);
  // Đổi nhóm / từ khóa thì bỏ các dòng đã tích (như danh mục hàng hóa).
  useEffect(() => setChecked(new Set()), [groupId, query]);
  useEffect(() => {
    if (!confirmDelete) return;
    const id = setTimeout(() => setConfirmDelete(false), 3500);
    return () => clearTimeout(id);
  }, [confirmDelete]);

  const rows = useMemo(() => {
    const ids = groupId ? subtree(groups, groupId) : null;
    const q = fold(query.trim());
    return branches.filter(
      (b) =>
        (!ids || (b.groupId !== null && ids.has(b.groupId))) &&
        (!q || [b.code, b.name, b.phone, b.email, b.address, b.taxCode].some((s) => s && fold(s).includes(q))),
    );
  }, [branches, groups, groupId, query]);

  const active = branches.find((b) => b.id === activeId) ?? null;
  // Dòng đã tích còn đang hiện: nút Xóa áp dụng cho các dòng này, không tích dòng nào thì cho dòng đang chọn.
  const picked = rows.filter((b) => checked.has(b.id));
  const toDelete = picked.length ? picked : active ? [active] : [];
  const deleteHasMain = toDelete.some((b) => b.main);

  /** Chạy một thao tác gọi API: báo lỗi bằng toast; trả về thành công hay không. */
  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await action();
      if (success) toast.success(success);
      await refresh();
      return true;
    } catch (err) {
      toast.error(errorText(err, t));
      return false;
    } finally {
      setBusy(false);
    }
  };

  // ----- nhóm -----
  const addGroup = async (parentId: string | null, name: string): Promise<string | null> => {
    setBusy(true);
    try {
      const created = await createBranchGroup(parentId, name);
      toast.success(t("branches.groups.added", { name }));
      await refresh();
      return created.id;
    } catch (err) {
      toast.error(errorText(err, t));
      return null;
    } finally {
      setBusy(false);
    }
  };
  const renameGroup = async (id: string, name: string) => {
    const g = groups.find((x) => x.id === id);
    if (g) await run(() => renameBranchGroup(g, name), t("branches.groups.renamed", { name }));
  };
  const removeGroup = (id: string) => run(() => deleteBranchGroup(id), t("branches.groups.deleted"));

  // ----- chi nhánh -----
  const saveBranch = async (input: BranchInput) => {
    const editing = dialog?.branch;
    const saved = editing ? await updateBranch(editing.id, input) : await createBranch(input);
    toast.success(t(editing ? "branches.saved" : "branches.added"), { description: `${saved.code} · ${saved.name}` });
    setDialog(null);
    setActiveId(saved.id);
    await refresh();
  };
  const makeMain = () => active && run(() => setMainBranch(active.id), t("branches.mainSet", { name: active.name }));
  const remove = async () => {
    if (!toDelete.length || deleteHasMain) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    const items = toDelete;
    const done = await run(
      async () => {
        for (const b of items) await deleteBranch(b.id); // lần lượt: lỗi ở chi nhánh nào thì dừng ở đó
      },
      items.length === 1 ? t("branches.deleted", { name: items[0].name }) : t("branches.deletedMany", { count: items.length }),
    );
    if (!done) await refresh(); // một phần có thể đã xóa trước khi lỗi
    setChecked(new Set());
    if (activeId && items.some((b) => b.id === activeId)) setActiveId(null);
  };

  const title = groupId ? groupPath(groups, groupId) : [t("branch.all")];

  if (status !== "ready") {
    return (
      <div className="flex h-full items-center justify-center p-6">
        {status === "loading" ? (
          <p className="flex items-center gap-2 text-sm text-stone-500">
            <Loader2 size={18} className="animate-spin text-gold-deep" />
            {t("branches.loading")}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="font-semibold text-ink">{t("branches.loadError")}</p>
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
              {t("branches.retry")}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-[560px] min-w-[1080px] gap-2.5 p-2.5">
      {treeOpen ? (
        <BranchGroupTree
          groups={groups}
          selected={groupId}
          onSelect={setGroupId}
          onAdd={addGroup}
          onRename={renameGroup}
          onDelete={removeGroup}
          onHide={() => setTreeOpen(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setTreeOpen(true)}
          title={t("branches.groups.show")}
          aria-label={t("branches.groups.show")}
          className={`${card} flex w-10 shrink-0 flex-col items-center gap-3 py-3 text-stone-500 hover:text-ink`}
        >
          <PanelLeftOpen size={17} />
          <span className="text-xs font-semibold tracking-wide [writing-mode:vertical-rl]">{t("branches.groups")}</span>
        </button>
      )}

      <section className={`${card} flex min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
        <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
          <div className="shrink-0">
            <h1 className="flex min-w-0 items-baseline gap-1.5 text-[15px] font-semibold text-ink">
              {title.map((s, i) => (
                <span key={i} className={`truncate ${i < title.length - 1 ? "font-normal text-stone-500" : ""}`}>
                  {s}
                  {i < title.length - 1 && <span className="ml-1.5 text-stone-300">›</span>}
                </span>
              ))}
            </h1>
            <p className="flex items-center gap-1.5 text-xs whitespace-nowrap text-stone-500">
              {t("branches.subtitle", { count: rows.length })}
              {picked.length > 0 && (
                <>
                  <span className="text-stone-300">·</span>
                  <span className="font-semibold text-ink">{t("branches.picked", { count: picked.length })}</span>
                  <button type="button" onClick={() => setChecked(new Set())} className="underline underline-offset-2 hover:text-ink">
                    {t("branches.unpick")}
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
              placeholder={t("branches.search")}
              aria-label={t("branches.search")}
              spellCheck={false}
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-stone-400"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label={t("branches.search.clear")} className="rounded p-0.5 text-stone-400 hover:text-ink">
                <X size={14} />
              </button>
            )}
          </label>

          <ToolButton onClick={() => active && setDialog({ branch: active })} disabled={!active || busy} title={t("branches.edit")}>
            <PencilLine size={16} />
            {t("branches.edit")}
          </ToolButton>
          <ToolButton onClick={() => void makeMain()} disabled={!active || active.main || !active.active || busy} title={t("branches.setMain.hint")}>
            <Star size={16} className="text-gold-deep" />
            {t("branches.setMain")}
          </ToolButton>
          <ToolButton
            onClick={() => void remove()}
            disabled={!toDelete.length || deleteHasMain || busy}
            danger={confirmDelete}
            title={deleteHasMain ? t("branches.deleteMain") : t("branches.delete")}
          >
            <Trash2 size={16} />
            {confirmDelete ? t("branches.confirm") : t("branches.delete")}
            {picked.length > 0 && <span className="text-xs tabular-nums opacity-80">({picked.length})</span>}
          </ToolButton>
          <button
            type="button"
            onClick={() => setDialog({ branch: null })}
            disabled={busy}
            className="ml-1 flex h-9 items-center gap-1.5 rounded-md bg-gold px-3.5 text-sm font-bold whitespace-nowrap text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-gold/50 active:translate-y-px disabled:opacity-60"
          >
            <Plus size={17} strokeWidth={2.4} />
            {t("branches.add")}
          </button>
        </div>

        <BranchTable
          rows={rows}
          groups={groups}
          activeId={activeId}
          onActivate={setActiveId}
          checked={checked}
          onCheck={(id) =>
            setChecked((c) => {
              const n = new Set(c);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              return n;
            })
          }
          onCheckAll={(on) => setChecked(on ? new Set(rows.map((b) => b.id)) : new Set())}
        />
      </section>

      {dialog && <BranchDialog groups={groups} branch={dialog.branch} defaultGroupId={groupId} onSave={saveBranch} onClose={() => setDialog(null)} />}
    </div>
  );
}
