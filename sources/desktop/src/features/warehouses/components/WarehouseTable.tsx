import { Warehouse as WarehouseIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import DataTable, { type Column } from "../../../components/ui/DataTable";
import StatusPill from "../../../components/ui/StatusPill";
import { fmtDate, fmtDateTime } from "../../products/lib/catalog";
import type { Branch } from "../../branches/lib/types";
import type { Warehouse, WarehouseGroup } from "../lib/types";

interface WarehouseTableProps {
  rows: Warehouse[];
  branches: Branch[];
  groups: WarehouseGroup[];
  activeId: string | null;
  /** Chọn dòng (để dùng các nút Sửa / Xóa). Bấm vào dòng không mở form sửa. */
  onActivate: (id: string) => void;
  checked: Set<string>;
  onCheck: (id: string) => void;
  onCheckAll: (on: boolean) => void;
  /** Bảng trống vì chưa có chi nhánh nào (khác với chưa có kho). */
  noBranch: boolean;
}

/** Cột của bảng kho, quầy (dùng cả khi xuất Excel). */
export function useWarehouseColumns(branches: Branch[], groups: WarehouseGroup[]): Column<Warehouse>[] {
  const { t } = useTranslation();
  const branchOf = (w: Warehouse) => branches.find((b) => b.id === w.branchId);
  const groupName = (w: Warehouse) => groups.find((g) => g.id === w.groupId)?.name ?? "";

  return [
    { key: "code", header: t("warehouses.col.code"), width: 120, sortValue: (w) => w.code, render: (w) => <span className="font-semibold tracking-wide">{w.code}</span> },
    {
      key: "name",
      header: t("warehouses.col.name"),
      sortValue: (w) => w.name,
      render: (w) => <span className="font-medium">{w.name}</span>,
      title: (w) => w.name,
    },
    {
      key: "branch",
      header: t("warehouses.col.branch"),
      width: 200,
      sortValue: (w) => branchOf(w)?.name,
      render: (w) => <span className="text-stone-600">{branchOf(w)?.name}</span>,
      title: (w) => {
        const b = branchOf(w);
        return b ? `${b.code} · ${b.name}` : null;
      },
    },
    {
      key: "group",
      header: t("warehouses.col.group"),
      width: 150,
      sortValue: groupName,
      render: (w) => (w.groupId ? <span className="text-stone-600">{groupName(w)}</span> : <span className="text-stone-400">{t("warehouses.noGroup")}</span>),
      title: groupName,
    },
    { key: "address", header: t("warehouses.col.address"), width: 220, sortValue: (w) => w.address, render: (w) => <span className="text-stone-600">{w.address}</span>, title: (w) => w.address },
    {
      key: "description",
      header: t("warehouses.col.description"),
      width: 200,
      sortValue: (w) => w.description,
      render: (w) => <span className="text-stone-600">{w.description}</span>,
      title: (w) => w.description,
    },
    {
      key: "status",
      header: t("warehouses.col.status"),
      width: 160,
      align: "center",
      sortValue: (w) => (w.active ? 0 : 1),
      render: (w) => <StatusPill tone={w.active ? "success" : "muted"}>{t(w.active ? "warehouses.status.active" : "warehouses.status.inactive")}</StatusPill>,
    },
    { key: "createdBy", header: t("warehouses.col.createdBy"), width: 140, sortValue: (w) => w.createdBy, render: (w) => <span className="text-stone-600">{w.createdBy}</span>, title: (w) => w.createdBy },
    { key: "updatedBy", header: t("warehouses.col.updatedBy"), width: 140, sortValue: (w) => w.updatedBy, render: (w) => <span className="text-stone-600">{w.updatedBy}</span>, title: (w) => w.updatedBy },
    {
      key: "created",
      header: t("warehouses.col.created"),
      width: 104,
      align: "center",
      sortValue: (w) => Date.parse(w.createdAt),
      render: (w) => <span className="text-stone-500 tabular-nums">{fmtDate(w.createdAt)}</span>,
      title: (w) => fmtDateTime(w.createdAt),
    },
    {
      key: "updated",
      header: t("warehouses.col.updated"),
      width: 104,
      align: "center",
      sortValue: (w) => Date.parse(w.updatedAt),
      render: (w) => <span className="text-stone-500 tabular-nums">{fmtDate(w.updatedAt)}</span>,
      title: (w) => fmtDateTime(w.updatedAt),
    },
  ];
}

/** "Danh sách kho, quầy" trên DataTable: chỉ khai báo cột. Kho ngừng hoạt động hiện mờ. */
export default function WarehouseTable({ rows, branches, groups, activeId, onActivate, checked, onCheck, onCheckAll, noBranch }: WarehouseTableProps) {
  const { t } = useTranslation();
  const columns = useWarehouseColumns(branches, groups);

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(w) => w.id}
      storageKey="warehouses"
      activeId={activeId}
      onActivate={onActivate}
      dimmed={(w) => !w.active}
      selection={{ checked, onToggle: onCheck, onToggleAll: onCheckAll, label: (w) => w.code, allLabel: t("warehouses.checkAll") }}
      empty={
        noBranch
          ? { icon: <WarehouseIcon size={26} />, title: t("warehouses.noBranch"), description: t("warehouses.noBranch.desc") }
          : { icon: <WarehouseIcon size={26} />, title: t("warehouses.empty"), description: t("warehouses.empty.desc") }
      }
    />
  );
}
