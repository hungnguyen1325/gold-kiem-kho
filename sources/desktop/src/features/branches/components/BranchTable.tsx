import { Store } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import StatusPill from "../../../components/ui/StatusPill";
import { fmtDate, fmtDateTime } from "../../products/lib/catalog";
import { groupPath } from "../lib/tree";
import type { Branch, BranchGroup } from "../lib/types";

interface BranchTableProps {
  rows: Branch[];
  groups: BranchGroup[];
  activeId: string | null;
  /** Chọn dòng (để dùng các nút Sửa / Đặt làm chính / Xóa). Bấm vào dòng không mở form sửa. */
  onActivate: (id: string) => void;
  /** Các dòng đã tích (xóa nhiều chi nhánh cùng lúc). */
  checked: Set<string>;
  onCheck: (id: string) => void;
  onCheckAll: (on: boolean) => void;
}

/** Cột của bảng chi nhánh (dùng cả khi xuất Excel). */
export function useBranchColumns(groups: BranchGroup[]): Column<Branch>[] {
  const { t } = useTranslation();
  const groupName = (id: string | null) => (id ? groupPath(groups, id).join(" › ") : "");

  return [
    { key: "code", header: t("branches.col.code"), width: 120, sortValue: (b) => b.code, render: (b) => <span className="font-semibold tracking-wide">{b.code}</span> },
    {
      key: "name",
      header: t("branches.col.name"),
      sortValue: (b) => b.name,
      render: (b) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{b.name}</span>
          {b.main && <span className="shrink-0 rounded bg-gold/15 px-1.5 py-px text-[11px] font-semibold text-gold-deep">{t("branch.main")}</span>}
        </span>
      ),
      title: (b) => (b.main ? `${b.name} (${t("branches.main")})` : b.name),
      excel: (b) => (b.main ? `${b.name} (${t("branches.main")})` : b.name),
    },
    {
      key: "group",
      header: t("branches.col.group"),
      width: 170,
      sortValue: (b) => groupName(b.groupId),
      render: (b) => (b.groupId ? <span className="text-stone-600">{groupName(b.groupId)}</span> : <span className="text-stone-400">{t("branches.noGroup")}</span>),
      title: (b) => groupName(b.groupId),
      excel: (b) => groupName(b.groupId),
    },
    { key: "phone", header: t("branches.col.phone"), width: 124, sortValue: (b) => b.phone, render: (b) => <span className="text-stone-600 tabular-nums">{b.phone}</span> },
    { key: "email", header: t("branches.col.email"), width: 190, sortValue: (b) => b.email, render: (b) => <span className="text-stone-600">{b.email}</span>, title: (b) => b.email },
    { key: "address", header: t("branches.col.address"), width: 240, sortValue: (b) => b.address, render: (b) => <span className="text-stone-600">{b.address}</span>, title: (b) => b.address },
    { key: "taxCode", header: t("branches.col.taxCode"), width: 116, sortValue: (b) => b.taxCode, render: (b) => <span className="text-stone-600 tabular-nums">{b.taxCode}</span> },
    {
      key: "status",
      header: t("branches.col.status"),
      width: 160,
      align: "center",
      sortValue: (b) => (b.active ? 0 : 1),
      render: (b) => <StatusPill tone={b.active ? "success" : "muted"}>{t(b.active ? "branches.status.active" : "branches.status.inactive")}</StatusPill>,
    },
    { key: "createdBy", header: t("branches.col.createdBy"), width: 140, sortValue: (b) => b.createdBy, render: (b) => <span className="text-stone-600">{b.createdBy}</span>, title: (b) => b.createdBy },
    { key: "updatedBy", header: t("branches.col.updatedBy"), width: 140, sortValue: (b) => b.updatedBy, render: (b) => <span className="text-stone-600">{b.updatedBy}</span>, title: (b) => b.updatedBy },
    {
      key: "created",
      header: t("branches.col.created"),
      width: 104,
      align: "center",
      sortValue: (b) => Date.parse(b.createdAt),
      render: (b) => <span className="text-stone-500 tabular-nums">{fmtDate(b.createdAt)}</span>,
      title: (b) => fmtDateTime(b.createdAt),
    },
    {
      key: "updated",
      header: t("branches.col.updated"),
      width: 104,
      align: "center",
      sortValue: (b) => Date.parse(b.updatedAt),
      render: (b) => <span className="text-stone-500 tabular-nums">{fmtDate(b.updatedAt)}</span>,
      title: (b) => fmtDateTime(b.updatedAt),
    },
  ];
}

/** "Danh sách chi nhánh" trên DataTable: chỉ khai báo cột. Chi nhánh ngừng hoạt động hiện mờ. */
export default function BranchTable({ rows, groups, activeId, onActivate, checked, onCheck, onCheckAll }: BranchTableProps) {
  const { t } = useTranslation();
  const columns = useBranchColumns(groups);

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(b) => b.id}
      storageKey="branches"
      activeId={activeId}
      onActivate={onActivate}
      dimmed={(b) => !b.active}
      selection={{ checked, onToggle: onCheck, onToggleAll: onCheckAll, label: (b) => b.code, allLabel: t("branches.checkAll") }}
      empty={{ icon: <Store size={26} />, title: t("branches.empty"), description: t("branches.empty.desc") }}
    />
  );
}
