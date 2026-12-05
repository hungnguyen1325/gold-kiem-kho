import { invoke, isTauri } from "@tauri-apps/api/core";
import { CFB } from "xlsx";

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

/*
 * File .xlsx được tự ghi (XML + nén ZIP bằng CFB có sẵn trong gói xlsx), vì bản xlsx miễn phí không ghi
 * được định dạng ô. Mỗi sheet: dòng tiêu đề lớn (gộp ô), dòng tiêu đề cột nền xanh đậm chữ trắng in đậm,
 * dữ liệu kẻ khung và tô xen kẽ, số có dấu phân cách hàng nghìn, dòng tổng in đậm nền vàng nhạt.
 * Dòng tiêu đề cột được cố định khi cuộn, có bộ lọc, và lặp lại ở mỗi trang khi in.
 */

const INK = "FF13294B";
const GOLD_DEEP = "FFA87A1F";
const IVORY = "FFF5F0E6";
const ZEBRA = "FFFBF8F2";
const LINE = "FFD9CDB8";
const MAX_DECIMALS = 4;

/** Kiểu ô (chỉ số trong cellXfs của styles.xml). */
const XF = {
  default: 0,
  title: 1,
  header: 2,
  text: 3,
  textZebra: 4,
  totalText: 5,
  /** Số có d chữ số thập phân: number + d, numberZebra + d, totalNumber + d. */
  number: 6,
  numberZebra: 6 + (MAX_DECIMALS + 1),
  totalNumber: 6 + 2 * (MAX_DECIMALS + 1),
};

function stylesXml() {
  const decimals = Array.from({ length: MAX_DECIMALS + 1 }, (_, d) => d);
  const numFmts = decimals.map((d) => `<numFmt numFmtId="${164 + d}" formatCode="#,##0${d ? "." + "0".repeat(d) : ""}"/>`);
  const xf = (font: number, fill: number, border: number, align: string, numFmt = 0) =>
    `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"` +
    `${numFmt ? ' applyNumberFormat="1"' : ""} applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
  const plain = 'vertical="center"';
  const left = plain;
  const right = 'horizontal="right" vertical="center"';
  const xfs = [
    xf(0, 0, 0, plain), // default
    xf(2, 0, 0, plain), // title
    xf(1, 2, 1, 'horizontal="center" vertical="center" wrapText="1"'), // header
    xf(0, 0, 1, left), // text
    xf(0, 4, 1, left), // textZebra
    xf(3, 3, 2, left), // totalText
    ...decimals.map((d) => xf(0, 0, 1, right, 164 + d)),
    ...decimals.map((d) => xf(0, 4, 1, right, 164 + d)),
    ...decimals.map((d) => xf(3, 3, 2, right, 164 + d)),
  ];
  const side = (tag: string, style: string, rgb: string) => `<${tag} style="${style}"><color rgb="${rgb}"/></${tag}>`;
  const thin = (tag: string) => side(tag, "thin", LINE);
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="${numFmts.length}">${numFmts.join("")}</numFmts>` +
    `<fonts count="4">` +
    `<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/><family val="2"/></font>` +
    `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>` +
    `<font><b/><sz val="15"/><color rgb="${INK}"/><name val="Calibri"/><family val="2"/></font>` +
    `<font><b/><sz val="11"/><color rgb="${INK}"/><name val="Calibri"/><family val="2"/></font>` +
    `</fonts>` +
    `<fills count="5">` +
    `<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="${INK}"/><bgColor indexed="64"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="${IVORY}"/><bgColor indexed="64"/></patternFill></fill>` +
    `<fill><patternFill patternType="solid"><fgColor rgb="${ZEBRA}"/><bgColor indexed="64"/></patternFill></fill>` +
    `</fills>` +
    `<borders count="3">` +
    `<border><left/><right/><top/><bottom/><diagonal/></border>` +
    `<border>${thin("left")}${thin("right")}${thin("top")}${thin("bottom")}<diagonal/></border>` +
    `<border>${thin("left")}${thin("right")}${side("top", "medium", GOLD_DEEP)}${side("bottom", "medium", GOLD_DEEP)}<diagonal/></border>` +
    `</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

const escapeXml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** A, B, …, Z, AA, AB… */
function colName(index: number) {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const isNumber = (v: Cell): v is number => typeof v === "number" && Number.isFinite(v);

/** Số chữ số thập phân cần để hiện đúng giá trị (tối đa MAX_DECIMALS). */
function decimalsOf(v: number) {
  for (let d = 0; d < MAX_DECIMALS; d++) {
    const scaled = v * 10 ** d;
    if (Math.abs(scaled - Math.round(scaled)) < 1e-6) return d;
  }
  return MAX_DECIMALS;
}

/** Chữ hiển thị gần đúng (để tính độ rộng cột). */
function displayLength(v: Cell, decimals: number) {
  if (v === null || v === undefined) return 0;
  if (isNumber(v)) return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).length;
  return Math.max(...String(v).split("\n").map((line) => line.length));
}

function cellXml(ref: string, value: Cell, style: number) {
  if (isNumber(value)) return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
  if (value === null || value === undefined || value === "" || typeof value === "number") return `<c r="${ref}" s="${style}"/>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
}

interface BuiltSheet {
  xml: string;
  /** Vùng bộ lọc và dòng lặp lại khi in (để khai báo trong workbook.xml). */
  filterRef: string;
  headerRow: number;
}

function sheetXml(sheet: SheetSpec): BuiltSheet {
  const colCount = Math.max(1, sheet.headers.length);
  const lastCol = colName(colCount - 1);
  const body = [...sheet.rows, ...(sheet.totals ? [sheet.totals] : [])];

  // Số chữ số thập phân thống nhất cho cả cột, để các số thẳng hàng.
  const decimals = Array.from({ length: colCount }, (_, c) =>
    body.reduce((max, row) => (isNumber(row[c]) ? Math.max(max, decimalsOf(row[c] as number)) : max), 0),
  );

  const rows: string[] = [];
  let r = 0;
  if (sheet.title) {
    r++;
    rows.push(`<row r="${r}" ht="28" customHeight="1">${cellXml(`A${r}`, sheet.title, XF.title)}</row>`);
    r++;
    rows.push(`<row r="${r}" ht="6" customHeight="1"/>`);
  }
  r++;
  const headerRow = r;
  rows.push(
    `<row r="${r}" ht="30" customHeight="1">` +
      sheet.headers.map((h, c) => cellXml(`${colName(c)}${r}`, h, XF.header)).join("") +
      `</row>`,
  );
  sheet.rows.forEach((row, i) => {
    r++;
    const zebra = i % 2 === 1;
    const cells = Array.from({ length: colCount }, (_, c) => {
      const v = row[c];
      const style = isNumber(v) ? (zebra ? XF.numberZebra : XF.number) + decimals[c] : zebra ? XF.textZebra : XF.text;
      return cellXml(`${colName(c)}${r}`, v, style);
    });
    rows.push(`<row r="${r}" ht="19" customHeight="1">${cells.join("")}</row>`);
  });
  const lastDataRow = Math.max(r, headerRow + 1);
  if (sheet.totals) {
    r++;
    const totals = sheet.totals;
    const cells = Array.from({ length: colCount }, (_, c) =>
      cellXml(`${colName(c)}${r}`, totals[c], isNumber(totals[c]) ? XF.totalNumber + decimals[c] : XF.totalText),
    );
    rows.push(`<row r="${r}" ht="21" customHeight="1">${cells.join("")}</row>`);
  }

  const widths =
    sheet.widths ??
    Array.from({ length: colCount }, (_, c) => {
      const data = Math.max(0, ...body.map((row) => displayLength(row[c], decimals[c])));
      // Tiêu đề cột được xuống dòng: chỉ cần đủ rộng cho từ dài nhất / nửa tiêu đề.
      const header = String(sheet.headers[c] ?? "");
      const headerNeed = Math.max(...header.split(/\s+/).map((w) => w.length), Math.ceil(header.length / 2));
      return Math.min(Math.max(data, headerNeed) + 3, 50);
    });
  const cols = widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${Math.max(w, 8)}" customWidth="1"/>`).join("");

  const filterRef = `A${headerRow}:${lastCol}${lastDataRow}`;
  const xml =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
    `<dimension ref="A1:${lastCol}${Math.max(r, 1)}"/>` +
    `<sheetViews><sheetView workbookViewId="0" zoomScale="100">` +
    `<pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/>` +
    `<selection pane="bottomLeft" activeCell="A${headerRow + 1}" sqref="A${headerRow + 1}"/>` +
    `</sheetView></sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    `<cols>${cols}</cols>` +
    `<sheetData>${rows.join("")}</sheetData>` +
    `<autoFilter ref="${filterRef}"/>` +
    (sheet.title && colCount > 1 ? `<mergeCells count="1"><mergeCell ref="A1:${lastCol}1"/></mergeCells>` : "") +
    `<printOptions horizontalCentered="1"/>` +
    `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>` +
    `<pageSetup paperSize="9" orientation="${colCount > 6 ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/>` +
    `<headerFooter><oddFooter>&amp;R&amp;P / &amp;N</oddFooter></headerFooter>` +
    `</worksheet>`;
  return { xml, filterRef, headerRow };
}

/** Tên sheet hợp lệ (≤ 31 ký tự, không trùng, không có ký tự cấm). */
function sheetNames(sheets: SheetSpec[]) {
  const used = new Set<string>();
  return sheets.map((s, i) => {
    const base = s.name.replace(/[\\/:*?"<>|[\]]/g, "-").replace(/^'+|'+$/g, "").trim().slice(0, 31) || `Sheet${i + 1}`;
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base.slice(0, 31 - String(n).length - 1)} ${n}`;
    used.add(name.toLowerCase());
    return name;
  });
}

/** Tạo nội dung file .xlsx có định dạng. */
export function buildXlsx(sheets: SheetSpec[]): Uint8Array {
  const list = sheets.length ? sheets : [{ name: "Sheet1", headers: [], rows: [] }];
  const names = sheetNames(list);
  const built = list.map(sheetXml);
  const quoted = (name: string) => `'${name.replace(/'/g, "''")}'`;
  const abs = (ref: string) => ref.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2");

  const definedNames = built
    .flatMap((b, i) => [
      `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${escapeXml(quoted(names[i]))}!${abs(b.filterRef)}</definedName>`,
      `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${escapeXml(quoted(names[i]))}!$${b.headerRow}:$${b.headerRow}</definedName>`,
    ])
    .join("");

  const files: Record<string, string> = {
    "[Content_Types].xml":
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      built
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join("") +
      `</Types>`,
    "_rels/.rels":
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
    "xl/workbook.xml":
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<bookViews><workbookView activeTab="0"/></bookViews>` +
      `<sheets>${names.map((n, i) => `<sheet name="${escapeXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>` +
      `<definedNames>${definedNames}</definedNames>` +
      `</workbook>`,
    "xl/_rels/workbook.xml.rels":
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      built
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join("") +
      `<Relationship Id="rId${built.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`,
    "xl/styles.xml": stylesXml(),
  };
  built.forEach((b, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = b.xml));

  const encoder = new TextEncoder();
  const zip = CFB.utils.cfb_new();
  for (const [path, content] of Object.entries(files)) CFB.utils.cfb_add(zip, path, encoder.encode(content));
  const out = CFB.write(zip, { fileType: "zip", type: "array", compression: true });
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/**
 * Xuất workbook .xlsx có định dạng. Trong app desktop: ghi vào thư mục Downloads (lệnh `save_excel`),
 * mở Explorer chọn sẵn file và trả về đường dẫn đã lưu; WebView của Tauri không tải được file kiểu
 * `<a download>`. Chạy trên trình duyệt (vite dev): tải xuống như thường, trả về tên file.
 */
export async function exportExcel(fileName: string, sheets: SheetSpec[]): Promise<string> {
  const data = buildXlsx(sheets);
  const name = `${safeName(fileName)}.xlsx`;
  if (!isTauri()) {
    const url = URL.createObjectURL(
      new Blob([data as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    );
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return name;
  }
  return invoke<string>("save_excel", data, { headers: { "x-file-name": encodeURIComponent(name) } });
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
