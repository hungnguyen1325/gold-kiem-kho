import { useEffect, useState } from "react";
import { FolderPlus, PanelLeftClose, PencilLine, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Folder, FootBtn, Row } from "../../../components/ui/TreeParts";
import { card } from "../../sales/components/ui";
import type { WarehouseGroup } from "../lib/types";

interface WarehouseTreeProps {
  groups: WarehouseGroup[];
  /** null = tất cả kho. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Mở form thêm nhóm kho. */
  onAdd: () => void;
  onEdit: (group: WarehouseGroup) => void;
  /** Trả về nhóm đã được xóa hay chưa. */
  onDelete: (id: string) => Promise<boolean>;
  onHide: () => void;
}

/** "Nhóm kho" bên trái trang Kho, quầy: Tất cả kho và các nhóm (một cấp, dùng chung cho mọi chi nhánh). */
export default function WarehouseTree({ groups, selected, onSelect, onAdd, onEdit, onDelete, onHide }: WarehouseTreeProps) {
  const { t } = useTranslation();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  // Nút xóa hỏi lại một lần; câu hỏi mất khi đổi nhóm đang chọn hoặc sau một lúc.
  useEffect(() => setConfirmDelete(false), [selected]);
  useEffect(() => {
    if (!confirmDelete) return;
    const id = setTimeout(() => setConfirmDelete(false), 3500);
    return () => clearTimeout(id);
  }, [confirmDelete]);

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
        <h2 className="flex-1 text-sm font-semibold text-ink">{t("warehouses.tree")}</h2>
        <button
          type="button"
          onClick={onHide}
          title={t("warehouses.tree.hide")}
          aria-label={t("warehouses.tree.hide")}
          className="rounded-md p-1.5 text-stone-400 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      <ul role="tree" aria-label={t("warehouses.tree")} className="min-h-0 flex-1 overflow-y-auto p-1.5 text-sm">
        <li role="treeitem" aria-selected={selected === null}>
          <Row depth={0} active={selected === null} onClick={() => onSelect(null)}>
            <WarehouseIcon size={16} className={selected === null ? "text-gold-deep" : "text-stone-500"} />
            <span className="truncate font-medium">{t("warehouses.all")}</span>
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
        <FootBtn onClick={onAdd} disabled={busy} title={t("warehouses.groups.addTitle")}>
          <FolderPlus size={16} className="text-gold-deep" />
          {t("warehouses.groups.add")}
        </FootBtn>
        <FootBtn onClick={() => group && onEdit(group)} disabled={!group || busy} title={t("warehouses.groups.edit")}>
          <PencilLine size={15} />
          {t("warehouses.groups.edit")}
        </FootBtn>
        <FootBtn onClick={remove} disabled={!group || busy} danger={confirmDelete} title={t("warehouses.groups.delete")}>
          <Trash2 size={15} />
          {confirmDelete ? t("warehouses.confirm") : t("warehouses.groups.delete")}
        </FootBtn>
      </div>
    </aside>
  );
}
