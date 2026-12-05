import { useState, type ReactNode } from "react";
import { FolderPlus, PanelLeftClose, PencilLine, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { card } from "../../features/sales/components/ui";
import { Folder, FootBtn, Row } from "./TreeParts";
import useConfirm from "./useConfirm";

export interface FlatGroup {
  id: string;
  name: string;
  description: string | null;
}

interface FlatGroupTreeProps<G extends FlatGroup> {
  /** Tiêu đề cây ("Nhóm khách hàng"…). */
  title: string;
  /** Dòng đầu tiên: tất cả, không lọc nhóm. */
  allLabel: string;
  allIcon: ReactNode;
  /** Chú thích nút thêm nhóm. */
  addTitle: string;
  groups: G[];
  /** null = tất cả. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  onAdd: () => void;
  onEdit: (group: G) => void;
  /** Trả về nhóm đã được xóa hay chưa. */
  onDelete: (id: string) => Promise<boolean>;
  onHide: () => void;
}

/** Cây nhóm một cấp bên trái trang danh mục (nhóm khách hàng, nhóm nhà cung cấp…), dùng chung cho mọi chi nhánh. */
export default function FlatGroupTree<G extends FlatGroup>({ title, allLabel, allIcon, addTitle, groups, selected, onSelect, onAdd, onEdit, onDelete, onHide }: FlatGroupTreeProps<G>) {
  const { t } = useTranslation();
  const [confirmDelete, setConfirmDelete] = useConfirm([selected]);
  const [busy, setBusy] = useState(false);

  const group = groups.find((g) => g.id === selected);
  const remove = async () => {
    if (!group) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    setBusy(true);
    try {
      if (await onDelete(group.id)) onSelect(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={`${card} flex w-[240px] shrink-0 flex-col overflow-hidden`} aria-busy={busy}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-3.5">
        <h2 className="flex-1 text-sm font-semibold text-ink">{title}</h2>
        <button
          type="button"
          onClick={onHide}
          title={t("common.tree.hide")}
          aria-label={t("common.tree.hide")}
          className="rounded-md p-1.5 text-stone-400 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      <ul role="tree" aria-label={title} className="min-h-0 flex-1 overflow-y-auto p-1.5 text-sm">
        <li role="treeitem" aria-selected={selected === null}>
          <Row depth={0} active={selected === null} onClick={() => onSelect(null)}>
            <span className={selected === null ? "text-gold-deep" : "text-stone-500"}>{allIcon}</span>
            <span className="truncate font-medium">{allLabel}</span>
          </Row>
        </li>
        {groups.map((g) => (
          <li key={g.id} role="treeitem" aria-selected={selected === g.id}>
            <Row depth={0} active={selected === g.id} onClick={() => onSelect(g.id)}>
              <Folder open={false} active={selected === g.id} />
              <span title={g.description ? `${g.name}: ${g.description}` : g.name} className="truncate">
                {g.name}
              </span>
            </Row>
          </li>
        ))}
      </ul>

      <div className="flex shrink-0 items-center gap-0.5 border-t border-line bg-ivory/40 p-1.5">
        <FootBtn onClick={onAdd} disabled={busy} title={addTitle}>
          <FolderPlus size={16} className="text-gold-deep" />
          {t("common.groups.add")}
        </FootBtn>
        <FootBtn onClick={() => group && onEdit(group)} disabled={!group || busy} title={t("common.edit")}>
          <PencilLine size={15} />
          {t("common.edit")}
        </FootBtn>
        <FootBtn onClick={remove} disabled={!group || busy} danger={confirmDelete} title={t("common.delete")}>
          <Trash2 size={15} />
          {confirmDelete ? t("common.confirm") : t("common.delete")}
        </FootBtn>
      </div>
    </aside>
  );
}
