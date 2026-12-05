import { useState, type ReactNode } from "react";
import { Boxes, FolderPlus, PanelLeftClose, PencilLine, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Chevron, Folder, FootBtn, Row } from "../../../components/ui/TreeParts";
import useConfirm from "../../../components/ui/useConfirm";
import { card } from "../../sales/components/ui";
import type { ProductGroup } from "../lib/types";

interface GroupTreeProps {
  groups: ProductGroup[];
  /** Nhóm đã có hàng hóa: không thêm nhóm con được. */
  withProducts: Set<string>;
  /** null = every product. */
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Mở form thêm nhóm (con của nhóm đang chọn, hoặc nhóm gốc). */
  onAdd: (parentId: string | null) => void;
  onEdit: (group: ProductGroup) => void;
  /** Trả về nhóm đã được xóa hay chưa (server từ chối nhóm còn nhóm con / còn hàng). */
  onDelete: (id: string) => Promise<boolean>;
  onHide: () => void;
}

/** "Nhóm hàng": cây nhiều cấp bên trái, dùng chung mọi chi nhánh. Thêm / sửa qua form, chỉ từ các nút bên dưới. */
export default function GroupTree({ groups, withProducts, selected, onSelect, onAdd, onEdit, onDelete, onHide }: GroupTreeProps) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useConfirm([selected]);
  const [busy, setBusy] = useState(false);

  const children = (parentId: string | null) => groups.filter((g) => g.parentId === parentId);
  const toggle = (id: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const renderLevel = (parentId: string | null, depth: number): ReactNode =>
    children(parentId).map((g) => {
      const kids = children(g.id);
      const open = !collapsed.has(g.id);
      return (
        <li key={g.id} role="treeitem" aria-expanded={kids.length ? open : undefined} aria-selected={selected === g.id}>
          <Row depth={depth} active={selected === g.id} onClick={() => onSelect(g.id)}>
            <Chevron open={open} hidden={!kids.length} onClick={() => toggle(g.id)} label={g.name} />
            <Folder open={open && kids.length > 0} active={selected === g.id} />
            <span className="truncate" title={`${g.code} · ${g.name}`}>
              {g.name}
            </span>
          </Row>
          {open && kids.length > 0 && <ul role="group">{renderLevel(g.id, depth + 1)}</ul>}
        </li>
      );
    });

  const selectedGroup = groups.find((g) => g.id === selected);
  const remove = async () => {
    if (!selectedGroup) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setConfirmDelete(false);
    setBusy(true);
    try {
      if (await onDelete(selectedGroup.id)) onSelect(selectedGroup.parentId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className={`${card} flex w-[224px] shrink-0 flex-col overflow-hidden`} aria-busy={busy}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-3.5">
        <h2 className="flex-1 text-sm font-semibold text-ink">{t("products.groups")}</h2>
        <button
          type="button"
          onClick={onHide}
          title={t("products.groups.hide")}
          aria-label={t("products.groups.hide")}
          className="rounded-md p-1.5 text-stone-400 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          <PanelLeftClose size={17} />
        </button>
      </div>

      <ul role="tree" aria-label={t("products.groups")} className="min-h-0 flex-1 overflow-y-auto p-1.5 text-sm">
        <li role="treeitem" aria-selected={selected === null}>
          <Row depth={0} active={selected === null} onClick={() => onSelect(null)}>
            <span className="w-4" />
            <Boxes size={16} className={selected === null ? "text-gold-deep" : "text-stone-500"} />
            <span className="truncate font-medium">{t("products.groups.all")}</span>
          </Row>
        </li>
        {renderLevel(null, 0)}
      </ul>

      <div className="flex shrink-0 items-center gap-0.5 border-t border-line bg-ivory/40 p-1.5">
        <FootBtn
          onClick={() => {
            if (selected) setCollapsed((c) => new Set([...c].filter((x) => x !== selected)));
            onAdd(selected);
          }}
          disabled={busy || (!!selected && withProducts.has(selected))}
          title={
            selectedGroup
              ? withProducts.has(selectedGroup.id)
                ? t("products.groups.hasProducts", { name: selectedGroup.name })
                : t("products.groups.addIn", { name: selectedGroup.name })
              : t("products.groups.addRoot")
          }
        >
          <FolderPlus size={16} className="text-gold-deep" />
          {t("products.groups.add")}
        </FootBtn>
        <FootBtn onClick={() => selectedGroup && onEdit(selectedGroup)} disabled={!selectedGroup || busy} title={t("common.edit")}>
          <PencilLine size={15} />
          {t("common.edit")}
        </FootBtn>
        <FootBtn onClick={() => void remove()} disabled={!selectedGroup || busy} danger={confirmDelete} title={t("products.groups.delete")}>
          <Trash2 size={15} />
          {confirmDelete ? t("products.confirm") : t("products.groups.delete")}
        </FootBtn>
      </div>
    </aside>
  );
}
