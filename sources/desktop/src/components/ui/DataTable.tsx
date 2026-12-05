import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Cell } from "../../libs/excel";
import useRowWindow, { SpacerRow } from "./useRowWindow";

/**
 * Bảng dữ liệu dùng chung (kiểu bảng tính: kẻ ô, tiêu đề dính, cuộn hai chiều, mỗi dòng một hàng chữ).
 * Màn hình chỉ khai báo cột; bảng lo phần khung, dòng đang chọn, phím mũi tên, ô tích chọn, dòng tổng, ô trống,
 * sắp xếp (bấm tiêu đề cột có `sortValue`: tăng → giảm → bỏ) và kéo mép phải tiêu đề để đổi độ rộng cột
 * (nhấp đúp mép để về mặc định; có `storageKey` thì nhớ độ rộng cho lần mở sau).
 *
 *   <DataTable rows={branches} rowKey={(b) => b.id} columns={COLUMNS} activeId={id} onActivate={setId} empty={…} />
 */

export type Align = "left" | "center" | "right";

export interface Column<T> {
  key: string;
  /** Nội dung tiêu đề cột (chữ hoặc icon). */
  header: ReactNode;
  /** Chú thích khi rê chuột / đọc màn hình cho tiêu đề (cần khi tiêu đề là icon). */
  headerTitle?: string;
  /** Độ rộng px; bỏ trống = cột co giãn lấy phần còn lại. */
  width?: number;
  align?: Align;
  render: (row: T) => ReactNode;
  /** Chú thích khi rê chuột vào ô (vd. nội dung đầy đủ của ô bị cắt). */
  title?: (row: T) => string | null | undefined;
  /** Giá trị để sắp xếp; có thì bấm tiêu đề để sắp xếp theo cột này. null / "" luôn xếp cuối. */
  sortValue?: (row: T) => SortValue;
  /** Độ rộng nhỏ nhất khi kéo (mặc định 48px). */
  minWidth?: number;
  /** Giá trị khi xuất Excel (vd. số thay cho chữ đã định dạng); bỏ trống = chữ hiển thị trong ô; false = không xuất cột. */
  excel?: ((row: T) => Cell) | false;
}

export type SortValue = string | number | boolean | null | undefined;
export type SortState = { key: string; dir: "asc" | "desc" } | null;

export interface Selection<T> {
  checked: Set<string>;
  onToggle: (id: string) => void;
  onToggleAll: (on: boolean) => void;
  /** Nhãn cho ô tích của từng dòng (đọc màn hình). */
  label: (row: T) => string;
  allLabel: string;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Dòng đang chọn (vạch vàng bên trái, nền vàng nhạt). */
  activeId?: string | null;
  /** Bấm vào dòng / phím mũi tên lên xuống. */
  onActivate?: (id: string) => void;
  /** Dòng hiện mờ (vd. ngừng hoạt động, đã bán). */
  dimmed?: (row: T) => boolean;
  /** Cột đầu có ô tích chọn nhiều dòng; phím Space tích / bỏ tích dòng đang đứng. */
  selection?: Selection<T>;
  /** Cột hẹp ở đầu dòng khi không có ô tích (vd. ngôi sao chi nhánh chính). */
  lead?: { header: ReactNode; headerTitle?: string; render: (row: T) => ReactNode; title?: (row: T) => string | undefined };
  /** Dòng tổng dính ở đáy: `label` chiếm các cột trước cột có giá trị đầu tiên. */
  footer?: { label: ReactNode; values: Record<string, ReactNode> };
  /** Hiện giữa bảng khi không có dòng nào. */
  empty?: { icon: ReactNode; title: string; description?: string };
  /** Độ rộng giả định của cột co giãn khi tính bề rộng tối thiểu của bảng. */
  flexWidth?: number;
  /** Khóa lưu độ rộng cột đã kéo (localStorage); bỏ trống = không nhớ. */
  storageKey?: string;
  /** Sắp xếp ban đầu. */
  defaultSort?: SortState;
}

const ALIGN: Record<Align, string> = { left: "text-left", center: "text-center", right: "text-right tabular-nums" };
const thBase =
  "sticky top-0 z-10 border-b border-r border-line bg-ivory text-[11px] leading-tight font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
const th = `${thBase} px-2 py-2`;
const JUSTIFY: Record<Align, string> = { left: "justify-start", center: "justify-center", right: "justify-end" };
const MIN_WIDTH = 48;

const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });
const blank = (v: SortValue) => v === null || v === undefined || v === "";
function compare(a: SortValue, b: SortValue): number {
  if (typeof a === "string" && typeof b === "string") return collator.compare(a, b);
  return Number(a) - Number(b);
}

const widthKey = (k: string) => `table.widths.${k}`;
function loadWidths(storageKey?: string): Record<string, number> {
  if (!storageKey) return {};
  try {
    const v = JSON.parse(localStorage.getItem(widthKey(storageKey)) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
function saveWidths(storageKey: string | undefined, w: Record<string, number>) {
  if (!storageKey) return;
  try {
    if (Object.keys(w).length) localStorage.setItem(widthKey(storageKey), JSON.stringify(w));
    else localStorage.removeItem(widthKey(storageKey));
  } catch {
    /* hết chỗ / bị chặn: chỉ không nhớ được */
  }
}
const td = "truncate border-b border-r border-line/60 px-2 last:border-r-0";
const foot = "sticky bottom-0 z-10 border-t border-r border-line bg-ivory px-2 py-2 text-[13px] font-semibold whitespace-nowrap text-ink tabular-nums last:border-r-0";
const checkbox = "size-4 cursor-pointer accent-ink align-middle";

export default function DataTable<T>({
  rows,
  columns,
  rowKey,
  activeId = null,
  onActivate,
  dimmed,
  selection,
  lead,
  footer,
  empty,
  flexWidth = 220,
  storageKey,
  defaultSort = null,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const hasLead = !!selection || !!lead;

  // Độ rộng đã kéo (ghi đè `width` khai báo). Cột co giãn khi kéo sẽ thành cột có độ rộng cố định.
  const [widths, setWidths] = useState<Record<string, number>>(() => loadWidths(storageKey));
  const widthsRef = useRef(widths);
  useEffect(() => {
    widthsRef.current = widths;
  }, [widths]);
  const [resizing, setResizing] = useState<string | null>(null);
  const widthOf = (c: Column<T>) => widths[c.key] ?? c.width;
  const hasFlex = columns.some((c) => widthOf(c) === undefined);
  const width = (hasLead ? 40 : 0) + columns.reduce((s, c) => s + (widthOf(c) ?? flexWidth), 0);
  // Còn cột co giãn: bảng phủ hết khung. Hết (đã kéo hết): bảng đúng tổng độ rộng các cột, mép cột chạy theo chuột.
  const fill = hasFlex || Object.keys(widths).length === 0;

  const startResize = (e: ReactPointerEvent<HTMLSpanElement>, c: Column<T>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const startX = e.clientX;
    const startW = handle.parentElement!.getBoundingClientRect().width;
    const min = c.minWidth ?? MIN_WIDTH;
    handle.setPointerCapture(e.pointerId);
    setResizing(c.key);
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (ev: PointerEvent) => {
      const w = Math.max(min, Math.round(startW + ev.clientX - startX));
      setWidths((prev) => (prev[c.key] === w ? prev : { ...prev, [c.key]: w }));
    };
    const up = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      setResizing(null);
      saveWidths(storageKey, widthsRef.current);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  };
  const resetWidth = (key: string) =>
    setWidths((prev) => {
      if (!(key in prev)) return prev;
      const n = { ...prev };
      delete n[key];
      saveWidths(storageKey, n);
      return n;
    });

  // Sắp xếp: bấm tiêu đề tăng → giảm → bỏ. Ô trống luôn ở cuối, bằng nhau giữ thứ tự gốc.
  const [sort, setSort] = useState<SortState>(defaultSort);
  const sortCol = sort ? columns.find((c) => c.key === sort.key && c.sortValue) : undefined;
  const sorted = useMemo(() => {
    if (!sort || !sortCol?.sortValue) return rows;
    const get = sortCol.sortValue;
    const sign = sort.dir === "asc" ? 1 : -1;
    return rows
      .map((row, i) => ({ row, i, v: get(row) }))
      .sort((a, b) => {
        const ea = blank(a.v);
        const eb = blank(b.v);
        if (ea || eb) return ea === eb ? a.i - b.i : ea ? 1 : -1;
        return sign * compare(a.v, b.v) || a.i - b.i;
      })
      .map((x) => x.row);
  }, [rows, sort, sortCol]);
  const toggleSort = (key: string) =>
    setSort((s) => (s?.key !== key ? { key, dir: "asc" } : s.dir === "asc" ? { key, dir: "desc" } : null));

  const all = !!selection && rows.length > 0 && rows.every((r) => selection.checked.has(rowKey(r)));
  const some = !!selection && !all && rows.some((r) => selection.checked.has(rowKey(r)));
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = some;
  }, [some]);

  const firstFooter = footer ? columns.findIndex((c) => c.key in footer.values) : -1;
  const span = columns.length + (hasLead ? 1 : 0);

  // Nhiều dòng: chỉ vẽ phần đang nhìn thấy.
  const scrollRef = useRef<HTMLDivElement>(null);
  const win = useRowWindow(scrollRef, sorted.length);

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={scrollRef} className="absolute inset-0 overflow-auto">
        <table style={fill ? { minWidth: width } : { width }} className={`${footer ? "h-full" : ""} ${fill ? "w-full" : ""} table-fixed border-separate border-spacing-0 text-[13px]`}>
          <colgroup>
            {hasLead && <col className="w-10" />}
            {columns.map((c) => (
              <col key={c.key} style={widthOf(c) ? { width: widthOf(c) } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {selection ? (
                <th className={`${th} text-center`}>
                  <input ref={allRef} type="checkbox" checked={all} onChange={(e) => selection.onToggleAll(e.target.checked)} aria-label={selection.allLabel} className={checkbox} />
                </th>
              ) : (
                lead && (
                  <th className={`${th} text-center`} title={lead.headerTitle} aria-label={lead.headerTitle}>
                    {lead.header}
                  </th>
                )
              )}
              {columns.map((c) => {
                const align = c.align ?? "left";
                const dir = sort?.key === c.key && c.sortValue ? sort.dir : null;
                const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={c.key}
                    title={c.headerTitle}
                    aria-label={c.sortValue ? undefined : c.headerTitle}
                    aria-sort={c.sortValue ? (dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none") : undefined}
                    className={`${thBase} group/th overflow-hidden p-0 ${ALIGN[align]}`}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        title={c.headerTitle ?? t("table.sort")}
                        aria-label={c.headerTitle}
                        className={`flex w-full items-center gap-1 px-2 py-2 uppercase outline-none transition-colors hover:bg-stone-200/40 hover:text-ink focus-visible:bg-gold/15 ${JUSTIFY[align]} ${dir ? "text-ink" : ""}`}
                      >
                        <span className="min-w-0 truncate">{c.header}</span>
                        <Icon size={12} aria-hidden className={`shrink-0 ${dir ? "text-gold-deep" : "opacity-0 group-hover/th:opacity-50"}`} />
                      </button>
                    ) : (
                      <div className={`flex items-center px-2 py-2 ${JUSTIFY[align]}`}>
                        <span className="min-w-0 truncate">{c.header}</span>
                      </div>
                    )}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      title={t("table.resize")}
                      onPointerDown={(e) => startResize(e, c)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        resetWidth(c.key);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none transition-colors ${
                        resizing === c.key ? "bg-gold" : "hover:bg-gold/50"
                      }`}
                    />
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <SpacerRow height={win.padTop} span={span} />
            {sorted.slice(win.start, win.end).map((row, i) => {
              const index = win.start + i;
              const id = rowKey(row);
              const active = id === activeId;
              const on = !!selection?.checked.has(id);
              return (
                <tr
                  key={id}
                  tabIndex={0}
                  aria-selected={active}
                  data-row={id}
                  onClick={() => onActivate?.(id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === " " && selection) {
                      e.preventDefault();
                      selection.onToggle(id);
                    }
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const nextIndex = index + (e.key === "ArrowDown" ? 1 : -1);
                      const next = sorted[nextIndex];
                      if (next) {
                        const nextId = rowKey(next);
                        win.focusRow(nextIndex, nextId);
                        onActivate?.(nextId);
                      }
                    }
                  }}
                  className={`h-9 cursor-default outline-none transition-colors ${active ? "bg-gold/12" : on ? "bg-gold/[0.06]" : "hover:bg-ivory/70"} ${
                    dimmed?.(row) ? "text-stone-400 [&_span]:text-stone-400" : "text-ink"
                  } focus-visible:bg-gold/12`}
                >
                  {hasLead && (
                    <td className={`${td} relative text-center`} title={lead?.title?.(row)}>
                      {active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-gold" />}
                      {selection ? (
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => selection.onToggle(id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={selection.label(row)}
                          className={checkbox}
                        />
                      ) : (
                        lead?.render(row)
                      )}
                    </td>
                  )}
                  {columns.map((c, i) => (
                    <td key={c.key} title={c.title?.(row) ?? undefined} className={`${td} ${ALIGN[c.align ?? "left"]} ${!hasLead && i === 0 ? "relative" : ""}`}>
                      {!hasLead && i === 0 && active && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-gold" />}
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
            <SpacerRow height={win.padBottom} span={span} />

            {/* Giữ dòng tổng ở đáy khi ít dòng; không kẻ ô bên dưới dòng cuối. */}
            {footer && (
              <tr aria-hidden className="h-full">
                <td colSpan={span} className="p-0" />
              </tr>
            )}
          </tbody>
          {footer && firstFooter >= 0 && (
            <tfoot>
              <tr>
                {hasLead && <td className={foot} />}
                {firstFooter > 0 && (
                  <td className={`${foot} font-normal text-stone-600`} colSpan={firstFooter}>
                    {footer.label}
                  </td>
                )}
                {columns.slice(firstFooter).map((c) => (
                  <td key={c.key} className={`${foot} ${ALIGN[c.align ?? "left"]}`}>
                    {footer.values[c.key] ?? ""}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {rows.length === 0 && empty && (
        // Đè lên bảng, giữa phần đang nhìn thấy (dù bảng rộng bao nhiêu), giữa tiêu đề và dòng tổng.
        <div className={`pointer-events-none absolute inset-x-0 top-10 flex items-center justify-center ${footer ? "bottom-14" : "bottom-4"}`}>
          <div className="flex flex-col items-center gap-2 text-center text-stone-500">
            <span className="flex size-14 items-center justify-center rounded-full bg-ivory text-gold-deep">{empty.icon}</span>
            <p className="font-semibold text-ink">{empty.title}</p>
            {empty.description && <p className="text-sm">{empty.description}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
