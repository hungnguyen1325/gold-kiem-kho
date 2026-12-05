import type { TFunction } from "i18next";
import type { Branch } from "../../features/branches/lib/types";
import { fmtDate, fmtDateTime } from "../../features/products/lib/catalog";
import type { Column } from "./DataTable";
import StatusPill from "./StatusPill";

/** Các cột hay dùng của bảng danh mục: chi nhánh, nhóm, trạng thái, người tạo / sửa, ngày tạo / sửa. */

interface Audited {
  active?: boolean;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

export function branchColumn<T extends { branchId: string }>(t: TFunction, branches: Branch[]): Column<T> {
  const of = (r: T) => branches.find((b) => b.id === r.branchId);
  return {
    key: "branch",
    header: t("common.branch"),
    width: 180,
    sortValue: (r) => of(r)?.name,
    render: (r) => <span className="text-stone-600">{of(r)?.name}</span>,
    title: (r) => {
      const b = of(r);
      return b ? `${b.code} · ${b.name}` : null;
    },
  };
}

export function groupColumn<T extends { groupId: string | null }>(t: TFunction, groups: { id: string; name: string }[]): Column<T> {
  const name = (r: T) => groups.find((g) => g.id === r.groupId)?.name ?? "";
  return {
    key: "group",
    header: t("common.group"),
    width: 150,
    sortValue: name,
    render: (r) => (r.groupId ? <span className="text-stone-600">{name(r)}</span> : <span className="text-stone-400">{t("common.noGroup")}</span>),
    title: name,
  };
}

/** Cột chữ thường (màu nhạt), có chú thích là chính giá trị. */
export function textColumn<T>(key: string, header: string, width: number, get: (r: T) => string | null | undefined): Column<T> {
  return { key, header, width, sortValue: get, render: (r) => <span className="text-stone-600">{get(r)}</span>, title: (r) => get(r) ?? null };
}

/** Cột trạng thái; nhãn mặc định "Đang hoạt động" / "Ngừng hoạt động". */
export function statusColumn<T extends { active: boolean }>(
  t: TFunction,
  on: "common.active" | "common.trading" = "common.active",
  off: "common.inactive" | "common.notTrading" = "common.inactive",
): Column<T> {
  return {
    key: "status",
    header: t("common.status"),
    width: 140,
    align: "center",
    sortValue: (r) => (r.active ? 0 : 1),
    render: (r) => <StatusPill tone={r.active ? "success" : "muted"}>{t(r.active ? on : off)}</StatusPill>,
  };
}

export function auditColumns<T extends Audited>(t: TFunction): Column<T>[] {
  const date = (key: "created" | "updated", get: (r: T) => string): Column<T> => ({
    key,
    header: t(key === "created" ? "common.created" : "common.updated"),
    width: 104,
    align: "center",
    sortValue: (r) => Date.parse(get(r)),
    render: (r) => <span className="text-stone-500 tabular-nums">{fmtDate(get(r))}</span>,
    title: (r) => fmtDateTime(get(r)),
  });
  return [
    textColumn("createdBy", t("common.createdBy"), 140, (r) => r.createdBy),
    textColumn("updatedBy", t("common.updatedBy"), 140, (r) => r.updatedBy),
    date("created", (r) => r.createdAt),
    date("updated", (r) => r.updatedAt),
  ];
}
