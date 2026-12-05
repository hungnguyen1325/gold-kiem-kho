import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PencilLine, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { errorText } from "../../features/branches/lib/errors";
import { fold } from "../../features/products/lib/catalog";
import { card } from "../../features/sales/components/ui";
import AddButton from "./AddButton";
import DataTable, { type Column } from "./DataTable";
import ExportMenu from "./ExportMenu";
import ListTitle from "./ListTitle";
import SearchBox from "./SearchBox";
import { exportTable } from "./tableExcel";
import { useToast } from "./Toast";
import ToolButton from "./ToolButton";
import useConfirm from "./useConfirm";

interface ListPageProps<T extends { id: string }> {
  /** Tiêu đề danh sách (vd. "Tài khoản kế toán"). */
  title: string;
  rows: T[];
  columns: Column<T>[];
  storageKey: string;
  icon: ReactNode;
  /** Các ô được tìm theo từ khóa. */
  searchText: (row: T) => (string | null | undefined)[];
  searchPlaceholder: string;
  addLabel: string;
  empty: { title: string; description?: string };
  dimmed?: (row: T) => boolean;
  onAdd: () => void;
  onEdit: (row: T) => void;
  /** Xóa một dòng; lỗi ném ra thì báo qua toast. */
  onDelete: (row: T) => Promise<void>;
  /** Tên dòng trong thông báo "Đã xóa …". */
  label: (row: T) => string;
  /** Khóa xóa cho một dòng (vd. chính tài khoản đang đăng nhập). */
  canDelete?: (row: T) => boolean;
  /** Nút thêm trên thanh công cụ, trước nút Sửa; nhận dòng đang chọn. */
  tools?: (active: T | null) => ReactNode;
  /** Phía trên bảng (vd. thẻ chuyển trang). */
  head?: ReactNode;
  footer?: { label: ReactNode; values: Record<string, ReactNode> };
  busy?: boolean;
}

/**
 * Trang danh mục một bảng: tìm nhanh, Xuất Excel (dòng đã tích / toàn bộ), Sửa / Xóa (bấm 2 lần) / Thêm trên thanh công cụ.
 * Chỉ sửa qua nút "Sửa" (không nhấp đúp). Lỗi báo bằng toast.
 */
export default function ListPage<T extends { id: string }>(p: ListPageProps<T>) {
  const { t } = useTranslation();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useConfirm([activeId]);
  useEffect(() => setChecked(new Set()), [query]);

  const rows = useMemo(() => {
    const q = fold(query.trim());
    return q ? p.rows.filter((r) => p.searchText(r).some((s) => s && fold(s).includes(q))) : p.rows;
  }, [p, query]);
  const active = p.rows.find((r) => r.id === activeId) ?? null;
  const picked = rows.filter((r) => checked.has(r.id));
  const deletable = !!active && (p.canDelete?.(active) ?? true);
  const busy = p.busy || deleting;

  const remove = async () => {
    if (!active || !deletable) return;
    if (!confirm) return setConfirm(true);
    setConfirm(false);
    setDeleting(true);
    try {
      await p.onDelete(active);
      toast.success(t("common.deleted", { name: p.label(active) }));
      setActiveId(null);
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className={`${card} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`} aria-busy={busy}>
      {p.head}
      <div className="flex shrink-0 items-center gap-1.5 border-b border-line py-2 pr-2 pl-4">
        <ListTitle title={p.title} picked={picked.length} onUnpick={() => setChecked(new Set())} />
        <SearchBox value={query} onChange={setQuery} placeholder={p.searchPlaceholder} className="mr-auto ml-4" />
        <ExportMenu checked={picked.length} total={p.rows.length} onExport={(scope) => exportTable(p.title, p.columns, scope === "checked" ? picked : p.rows)} />
        {p.tools?.(active)}
        <ToolButton onClick={() => active && p.onEdit(active)} disabled={!active || busy} title={t("common.edit")}>
          <PencilLine size={16} />
          {t("common.edit")}
        </ToolButton>
        <ToolButton onClick={() => void remove()} disabled={!deletable || busy} danger={confirm} title={t("common.delete")}>
          <Trash2 size={16} />
          {confirm ? t("common.confirm") : t("common.delete")}
        </ToolButton>
        <AddButton onClick={p.onAdd} disabled={busy}>
          {p.addLabel}
        </AddButton>
      </div>
      <DataTable
        rows={rows}
        columns={p.columns}
        rowKey={(r) => r.id}
        storageKey={p.storageKey}
        activeId={activeId}
        onActivate={setActiveId}
        dimmed={p.dimmed}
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
          label: p.label,
          allLabel: t("common.checkAll"),
        }}
        footer={p.footer}
        empty={{ icon: p.icon, title: p.empty.title, description: p.empty.description }}
      />
    </section>
  );
}

/**
 * Gửi form trong hộp thoại, lỗi báo qua toast (không hiện trong form):
 * `invalid` = câu báo lỗi đầu tiên của form (null = hợp lệ).
 */
export function useToastSubmit() {
  const { t } = useTranslation();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submit = async (invalid: string | null, action: () => Promise<void>) => {
    setSubmitted(true);
    if (invalid) return void toast.warning(invalid);
    if (saving) return;
    setSaving(true);
    try {
      await action();
    } catch (err) {
      toast.error(t("common.saveFailed"), { description: errorText(err, t) });
    } finally {
      setSaving(false);
    }
  };
  return { saving, submitted, submit };
}
