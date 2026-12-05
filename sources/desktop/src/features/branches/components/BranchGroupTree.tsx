import { useEffect, useRef, useState, type ReactNode } from "react";
import { FolderPlus, PanelLeftClose, PencilLine, Store, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Chevron, Folder, FootBtn, Row } from "../../../components/ui/TreeParts";
import { card } from "../../sales/components/ui";
import type { BranchGroup } from "../lib/types";

interface BranchGroupTreeProps {
  groups: BranchGroup[];
  /** null = tất cả chi nhánh. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Gọi API; trả id nhóm mới, hoặc null nếu lỗi (trang cha đã báo lỗi). */
  onAdd: (parentId: string | null, name: string) => Promise<string | null>;
  onRename: (id: string, name: string) => Promise<void>;
  /** Trả về nhóm đã được xóa hay chưa. */
  onDelete: (id: string) => Promise<boolean>;
  onHide: () => void;
}

type Editing = { kind: "add"; parentId: string | null } | { kind: "rename"; id: string } | null;

/** "Nhóm chi nhánh": cây thư mục bên trái, cùng kiểu cây nhóm hàng. Thêm / đổi tên ngay trên cây, từ các nút bên dưới. */
export default function BranchGroupTree({ groups, selected, onSelect, onAdd, onRename, onDelete, onHide }: BranchGroupTreeProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Editing>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Nút xóa hỏi lại một lần; câu hỏi mất khi đổi nhóm đang chọn hoặc sau một lúc.
  useEffect(() => {
    setConfirmDelete(false);
  }, [selected]);
  useEffect(() => {
    if (!confirmDelete) return;
    const id = setTimeout(() => setConfirmDelete(false), 3500);
    return () => clearTimeout(id);
  }, [confirmDelete]);

  const children = (parentId: string | null) => groups.filter((g) => g.parentId === parentId);
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const startAdd = () => {
    if (selected) setCollapsed((c) => (c.has(selected) ? new Set([...c].filter((x) => x !== selected)) : c));
    setEditing({ kind: "add", parentId: selected });
  };
  const commit = async (name: string) => {
    const e = editing;
    setEditing(null);
    if (!e || !name.trim()) return;
    setBusy(true);
    try {
      if (e.kind === "add") {
        const id = await onAdd(e.parentId, name.trim());
        if (id) onSelect(id);
      } else {
        const current = groups.find((g) => g.id === e.id);
        if (current && current.name !== name.trim()) await onRename(e.id, name.trim());
      }
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!selected) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    setBusy(true);
    try {
      const parentId = groups.find((g) => g.id === selected)?.parentId ?? null;
      if (await onDelete(selected)) onSelect(parentId);
    } finally {
      setBusy(false);
    }
  };

  const renderLevel = (parentId: string | null, depth: number): ReactNode => (
    <>
      {children(parentId).map((g) => {
        const kids = children(g.id);
        const open = !collapsed.has(g.id);
        const renaming = editing?.kind === "rename" && editing.id === g.id;
        const adding = editing?.kind === "add" && editing.parentId === g.id;
        return (
          <li key={g.id} role="treeitem" aria-expanded={kids.length ? open : undefined} aria-selected={selected === g.id}>
            {renaming ? (
              <NameInput depth={depth} initial={g.name} onDone={commit} />
            ) : (
              <Row depth={depth} active={selected === g.id} onClick={() => onSelect(g.id)}>
                <Chevron open={open} hidden={!kids.length} onClick={() => toggle(g.id)} label={g.name} />
                <Folder open={open && kids.length > 0} active={selected === g.id} />
                <span className="truncate">{g.name}</span>
              </Row>
            )}
            {((open && kids.length > 0) || adding) && (
              <ul role="group">
                {open && renderLevel(g.id, depth + 1)}
                {adding && (
                  <li>
                    <NameInput depth={depth + 1} initial="" onDone={commit} />
                  </li>
                )}
              </ul>
            )}
          </li>
        );
      })}
    </>
  );

  const selectedGroup = groups.find((g) => g.id === selected);

  return (
    <aside className={`${card} flex w-[240px] shrink-0 flex-col overflow-hidden`} aria-busy={busy}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-3.5">
        <h2 className="flex-1 text-sm font-semibold text-ink">{t("branches.groups")}</h2>
        <button
          type="button"
          onClick={onHide}
          title={t("branches.groups.hide")}
          aria-label={t("branches.groups.hide")}
          className="rounded-md p-1.5 text-stone-400 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      <ul role="tree" aria-label={t("branches.groups")} className="min-h-0 flex-1 overflow-y-auto p-1.5 text-sm">
        <li role="treeitem" aria-selected={selected === null}>
          <Row depth={0} active={selected === null} onClick={() => onSelect(null)}>
            <span className="w-4" />
            <Store size={16} className={selected === null ? "text-gold-deep" : "text-stone-500"} />
            <span className="truncate font-medium">{t("branch.all")}</span>
          </Row>
        </li>
        {renderLevel(null, 0)}
        {editing?.kind === "add" && editing.parentId === null && (
          <li>
            <NameInput depth={0} initial="" onDone={commit} />
          </li>
        )}
      </ul>

      <div className="flex shrink-0 items-center gap-0.5 border-t border-line bg-ivory/40 p-1.5">
        <FootBtn onClick={startAdd} disabled={busy} title={selectedGroup ? t("branches.groups.addIn", { name: selectedGroup.name }) : t("branches.groups.addRoot")}>
          <FolderPlus size={16} className="text-gold-deep" />
          {t("branches.groups.add")}
        </FootBtn>
        <FootBtn onClick={() => selected && setEditing({ kind: "rename", id: selected })} disabled={!selected || busy} title={t("branches.groups.rename")}>
          <PencilLine size={15} />
          {t("branches.groups.rename")}
        </FootBtn>
        <FootBtn onClick={remove} disabled={!selected || busy} danger={confirmDelete} title={t("branches.groups.delete")}>
          <Trash2 size={15} />
          {confirmDelete ? t("branches.confirm") : t("branches.groups.delete")}
        </FootBtn>
      </div>
    </aside>
  );
}

function NameInput({ depth, initial, onDone }: { depth: number; initial: string; onDone: (name: string) => void }) {
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const finish = (name: string) => {
    if (done.current) return;
    done.current = true;
    onDone(name);
  };
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <div style={{ paddingLeft: 6 + depth * 16 + 22 }} className="flex h-8 items-center pr-1">
      <input
        ref={ref}
        value={v}
        maxLength={255}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") finish(v);
          if (e.key === "Escape") finish("");
        }}
        onBlur={() => finish(v)}
        placeholder={t("branches.groups.newName")}
        aria-label={t("branches.groups.newName")}
        className="h-7 w-full min-w-0 rounded border border-gold bg-white px-2 text-sm text-ink outline-none ring-2 ring-gold/25"
      />
    </div>
  );
}
