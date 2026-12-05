import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { fold } from "../../features/products/lib/catalog";

export interface ComboOption {
  id: string;
  label: string;
  /** Chữ phụ bên phải (vd. mã, nhóm cha); cũng được dùng để so khớp. */
  hint?: string;
}

interface ComboInputProps {
  options: ComboOption[];
  /**
   * id đang chọn; "" = để trống (tất cả); null = đã gõ nhưng không có mục nào khớp.
   * free: giá trị là chính chữ đã gõ (lọc "có chứa"), gợi ý chỉ để chọn cho nhanh.
   */
  value: string | null;
  onChange: (value: string | null) => void;
  free?: boolean;
  placeholder?: string;
  label?: string;
  className?: string;
}

const MAX_SHOWN = 60;

/** Mục khớp nhất: trùng hẳn, rồi bắt đầu bằng, rồi có chứa (không dấu, không phân biệt hoa thường). */
function rank(options: ComboOption[], text: string) {
  const q = fold(text.trim());
  if (!q) return options;
  const score = (o: ComboOption) => {
    const l = fold(o.label);
    const h = fold(o.hint ?? "");
    if (l === q || h === q) return 0;
    if (l.startsWith(q) || h.startsWith(q)) return 1;
    if (l.includes(q) || h.includes(q)) return 2;
    return 9;
  };
  return options
    .map((o, i) => ({ o, s: score(o), i }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((x) => x.o);
}

/**
 * Ô gõ có gợi ý (thay cho ô chọn): để trống = tất cả; gõ thì hiện các mục khớp (không dấu),
 * ↑ ↓ Enter hoặc bấm để chọn. Rời ô hoặc Enter mà chưa chọn: lấy mục khớp nhất; không mục nào khớp thì báo đỏ (value = null).
 * Danh sách gợi ý vẽ qua portal để không bị khung cuộn cắt mất.
 */
export default function ComboInput({ options, value, onChange, free, placeholder, label, className = "" }: ComboInputProps) {
  const id = useId();
  const labelOf = (v: string | null) => (free ? (v ?? "") : (options.find((o) => o.id === v)?.label ?? ""));
  const [text, setText] = useState(() => labelOf(value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Giá trị đổi từ ngoài (vd. Bỏ lọc): hiện lại đúng nhãn. null giữ nguyên chữ đang gõ.
  useEffect(() => {
    if (value !== null) setText(labelOf(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options]);

  const matches = useMemo(() => rank(options, text).slice(0, MAX_SHOWN), [options, text]);
  const invalid = !free && value === null && text.trim() !== "";

  useLayoutEffect(() => {
    if (open) setRect(inputRef.current?.getBoundingClientRect() ?? null);
  }, [open, text]);
  useEffect(() => {
    if (!open) return;
    // Khung cuộn / cửa sổ đổi: đóng gợi ý cho khỏi lệch chỗ.
    const close = (e: Event) => !listRef.current?.contains(e.target as Node) && setOpen(false);
    const view = viewOf(inputRef.current);
    view.addEventListener("resize", close);
    view.addEventListener("scroll", close, true);
    return () => {
      view.removeEventListener("resize", close);
      view.removeEventListener("scroll", close, true);
    };
  }, [open]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const pick = (o: ComboOption) => {
    setText(o.label);
    onChange(free ? o.label : o.id);
    setOpen(false);
  };

  /** Chốt chữ đang gõ thành một giá trị. */
  const commit = () => {
    if (free) return onChange(text.trim());
    if (!text.trim()) return onChange("");
    if (value && text === labelOf(value)) return;
    const best = rank(options, text)[0];
    if (best) {
      setText(best.label);
      onChange(best.id);
    } else onChange(null);
  };

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-invalid={invalid}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onFocus={(e) => {
          setOpen(true);
          setActive(0);
          e.target.select();
        }}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
          if (free) onChange(e.target.value.trim());
          else if (!e.target.value.trim()) onChange("");
        }}
        onBlur={() => {
          setOpen(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return setOpen(true);
            setActive((a) => Math.max(0, Math.min(matches.length - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
          } else if (e.key === "Enter") {
            // Gợi ý đang mở: Enter chọn mục đó (không gửi form). Đã đóng: chốt chữ rồi để form tìm.
            if (open && matches[active] && text.trim()) {
              e.preventDefault();
              pick(matches[active]);
            } else commit();
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={`h-9 w-full min-w-0 rounded-md border bg-white pr-7 pl-2.5 text-sm text-ink outline-none transition-colors placeholder:text-stone-400 focus:ring-2 ${
          invalid ? "border-red-400 bg-red-50 focus:ring-red-200" : "border-line hover:border-stone-300 focus:border-gold focus:ring-gold/30"
        }`}
      />
      {text && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="×"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setText("");
            onChange("");
            inputRef.current?.focus();
          }}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:bg-ivory hover:text-ink"
        >
          <X size={13} />
        </button>
      )}
      {open &&
        rect &&
        matches.length > 0 &&
        inputRef.current &&
        createPortal(
          <ul
            ref={listRef}
            id={`${id}-list`}
            role="listbox"
            style={{ position: "fixed", ...(viewOf(inputRef.current).innerHeight - rect.bottom < 160 && rect.top > 160 ? { bottom: viewOf(inputRef.current).innerHeight - rect.top + 4, maxHeight: Math.min(256, rect.top - 12) } : { top: rect.bottom + 4, maxHeight: Math.min(256, Math.max(60, viewOf(inputRef.current).innerHeight - rect.bottom - 12)) }), left: Math.max(8, Math.min(rect.left, viewOf(inputRef.current).innerWidth - Math.max(rect.width, 240) - 8)), width: Math.min(Math.max(rect.width, 240), viewOf(inputRef.current).innerWidth - 16) }}
            className="animate-popover-in z-[60] max-h-64 overflow-y-auto rounded-lg border border-line bg-paper py-1 text-sm shadow-[0_18px_48px_-20px_rgb(19_41_75/0.5)]"
          >
            {matches.map((o, i) => (
              <li
                key={o.id}
                data-i={i}
                role="option"
                aria-selected={i === active}
                // mousedown: chọn trước khi ô nhập mất focus.
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-baseline gap-2 px-3 py-1.5 ${i === active ? "bg-gold/15 text-ink" : "text-stone-700"} ${!free && o.id === value ? "font-semibold" : ""}`}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span title={o.hint} className="max-w-[40%] shrink-0 truncate text-[11px] text-stone-400">{o.hint}</span>}
              </li>
            ))}
          </ul>,
          // Cửa sổ chứa ô nhập: hộp thoại có thể nằm trong cửa sổ riêng (DialogWindow).
          inputRef.current.ownerDocument.body,
        )}
    </div>
  );
}

/** Cửa sổ chứa phần tử (cửa sổ chính, hoặc cửa sổ riêng của hộp thoại). */
function viewOf(el: Element | null): Window {
  return el?.ownerDocument.defaultView ?? window;
}
