import * as XLSX from "xlsx";

/** Giá trị một ô trong file Excel. */
export type Cell = string | number | null | undefined;

/** Một sheet: tiêu đề (tuỳ chọn), dòng tiêu đề cột, dữ liệu và dòng tổng. */
export interface SheetSpec {
  name: string;
  title?: string;
  headers: string[];
  rows: Cell[][];
  totals?: Cell[];
  widths?: number[];
}

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, "-").slice(0, 80);

/** Xuất workbook .xlsx và tải xuống (WebView2 mở hộp thoại lưu của hệ điều hành). */
export function exportExcel(fileName: string, sheets: SheetSpec[]) {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const aoa: Cell[][] = [];
    if (sheet.title) {
      aoa.push([sheet.title]);
      aoa.push([]);
    }
    aoa.push(sheet.headers);
    for (const row of sheet.rows) aoa.push(row);
    if (sheet.totals) aoa.push(sheet.totals);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = (sheet.widths ?? sheet.headers.map((header, i) => {
      const longest = Math.max(header.length, ...sheet.rows.map((row) => String(row[i] ?? "").length));
      return Math.min(Math.max(longest + 2, 9), 42);
    })).map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, safeName(sheet.name).slice(0, 31) || "Sheet");
  }
  XLSX.writeFile(wb, `${safeName(fileName)}.xlsx`, { compression: true });
}

/** Nhãn khoảng ngày cho tiêu đề file: "01/12/2026 - 05/12/2026" hoặc "Tất cả". */
export function periodLabel(from: string | null, to: string | null) {
  if (!from && !to) return "Tất cả";
  const fmt = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "…");
  return `${fmt(from)} - ${fmt(to)}`;
}

/** Tên file có khoảng ngày, ví dụ: bang-ke-ban-hang-2026-12-01_2026-12-05. */
export function periodFile(base: string, from: string | null, to: string | null) {
  return `${base}-${from ?? "dau-ky"}_${to ?? "cuoi-ky"}`;
}
