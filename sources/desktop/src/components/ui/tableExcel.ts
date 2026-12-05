import { isValidElement, type ReactNode } from "react";
import { exportExcel, type Cell } from "../../libs/excel";
import type { Column } from "./DataTable";

/** Chữ hiển thị của một ô: chuỗi, số và chữ trong các thẻ lồng nhau; icon / phần tử không có chữ cho chuỗi rỗng. */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number" || typeof node === "bigint") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}

const headerText = <T,>(c: Column<T>) => c.headerTitle ?? nodeText(c.header);
const today = () => new Date().toLocaleDateString("sv-SE"); // yyyy-mm-dd theo giờ máy

/**
 * Xuất các dòng của một bảng danh mục ra file Excel, đúng các cột của bảng.
 * Giá trị ô: `excel` của cột nếu có, không thì chữ đang hiển thị trong ô. Cột không có tiêu đề (vd. nút thao tác)
 * hoặc `excel: false` thì bỏ.
 */
export function exportTable<T>(name: string, columns: Column<T>[], rows: T[]): Promise<string> {
  const cols = columns.filter((c) => c.excel !== false && (c.excel || headerText(c)));
  return exportExcel(`${name} ${today()}`, [
    {
      name,
      title: `${name} · ${new Date().toLocaleDateString("vi-VN")}`,
      headers: cols.map((c) => headerText(c) || c.key),
      rows: rows.map((r): Cell[] => cols.map((c) => (c.excel ? c.excel(r) : nodeText(c.render(r)).trim()))),
    },
  ]);
}
