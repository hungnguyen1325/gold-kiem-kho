import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";

/** Ít dòng hơn chừng này thì vẽ hết như thường. */
const MIN_ROWS = 120;
/** Vẽ thêm chừng này dòng trên / dưới phần đang nhìn thấy. */
const OVERSCAN = 30;
/** Làm tròn mốc đầu / cuối để cuộn từng chút không phải vẽ lại. */
const STEP = 10;
/** Chiều cao dòng giả định trước khi đo được (h-9). */
const DEFAULT_ROW = 36;

export interface RowWindow {
  /** Vẽ các dòng [start, end). */
  start: number;
  end: number;
  /** Chiều cao phần dòng không vẽ ở trên / dưới (dùng cho <SpacerRow>). */
  padTop: number;
  padBottom: number;
  /** Đưa dòng thứ `index` vào tầm nhìn rồi đặt con trỏ vào nó (`tr[data-row=id]`). */
  focusRow: (index: number, id: string) => void;
}

interface Range {
  start: number;
  end: number;
  rowH: number;
}

/**
 * Bảng nhiều dòng: chỉ vẽ phần đang nhìn thấy trong khung cuộn `scrollRef` (cộng một ít trên dưới),
 * phần còn lại thay bằng dòng đệm cao đúng bằng. Dòng của bảng phải cao đều (một hàng chữ) và có `data-row`.
 * Bảng ít dòng (dưới MIN_ROWS) vẽ hết.
 */
export default function useRowWindow(scrollRef: RefObject<HTMLElement | null>, count: number): RowWindow {
  const on = count > MIN_ROWS;
  const [range, setRange] = useState<Range>({ start: 0, end: Math.min(count, 60), rowH: DEFAULT_ROW });
  const pendingFocus = useRef<string | null>(null);

  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const row = el.querySelector<HTMLElement>("tbody tr[data-row]");
    const rowH = row && row.offsetHeight > 0 ? row.offsetHeight : DEFAULT_ROW;
    const head = el.querySelector<HTMLElement>("thead")?.offsetHeight ?? 0;
    const first = Math.floor(Math.max(0, el.scrollTop - head) / rowH);
    const visible = Math.ceil(el.clientHeight / rowH);
    const start = Math.max(0, Math.floor((first - OVERSCAN) / STEP) * STEP);
    const end = Math.min(count, Math.ceil((first + visible + OVERSCAN) / STEP) * STEP);
    setRange((r) => (r.start === start && r.end === end && r.rowH === rowH ? r : { start, end, rowH }));
  }, [scrollRef, count]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!on || !el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    // Đổi cỡ khung, hoặc tab đang ẩn được hiện lại (cao 0 → cao thật).
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [on, measure, scrollRef]);

  // Dòng cần đặt con trỏ có thể chỉ được vẽ ở lần render sau khi cuộn.
  useLayoutEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    const row = scrollRef.current?.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(id)}"]`);
    if (row) {
      pendingFocus.current = null;
      row.focus({ preventScroll: true });
    }
  });

  const focusRow = useCallback(
    (index: number, id: string) => {
      const el = scrollRef.current;
      if (!el) return;
      const row = el.querySelector<HTMLElement>("tbody tr[data-row]");
      const rowH = row && row.offsetHeight > 0 ? row.offsetHeight : DEFAULT_ROW;
      const head = el.querySelector<HTMLElement>("thead")?.offsetHeight ?? 0;
      const foot = el.querySelector<HTMLElement>("tfoot")?.offsetHeight ?? 0;
      const top = index * rowH;
      // Tiêu đề và dòng tổng dính đè lên mép trên / dưới khung.
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + rowH > el.scrollTop + el.clientHeight - head - foot) el.scrollTop = top + rowH - el.clientHeight + head + foot;
      pendingFocus.current = id;
      const target = el.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(id)}"]`);
      if (target) {
        pendingFocus.current = null;
        target.focus({ preventScroll: true });
      }
      if (on) measure();
    },
    [scrollRef, on, measure],
  );

  if (!on) return { start: 0, end: count, padTop: 0, padBottom: 0, focusRow };
  const start = Math.min(range.start, count);
  const end = Math.min(Math.max(range.end, start), count);
  return { start, end, padTop: start * range.rowH, padBottom: (count - end) * range.rowH, focusRow };
}

/** Dòng đệm thay cho các dòng không vẽ. */
export function SpacerRow({ height, span }: { height: number; span: number }) {
  if (height <= 0) return null;
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={span} className="p-0" />
    </tr>
  );
}
