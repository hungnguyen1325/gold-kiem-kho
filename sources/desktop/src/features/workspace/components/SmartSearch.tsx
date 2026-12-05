import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ScanSearch } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MODULE_GROUPS, MODULES, type ModuleId, type ModuleInfo } from "../../modules/lib/modules";
import { rankItem } from "../lib/search";
import { isBuilt } from "../lib/screens";

type Option = { kind: "slash" } | { kind: "module"; module: ModuleInfo; hits: number[] };
interface Section {
  title?: string;
  /** Show each row's group on the right (ranked lists mix groups). */
  showGroup?: boolean;
  options: Option[];
}

const GROUP_LABEL = Object.fromEntries(MODULE_GROUPS.map((g) => [g.id, g.label]));
const SUGGESTIONS = 5;

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

/**
 * Header search box, VS Code command-palette style:
 * - "/" (or Ctrl+K) anywhere focuses it in function mode; "/" + text filters the functions (fuzzy, no accents).
 * - Plain text: data search (not built yet) plus a few matching functions.
 * ↑/↓ select · Enter open · Esc clear, then close.
 */
export default function SmartSearch({ onOpen }: { onOpen: (id: ModuleId) => void }) {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const optionId = (i: number) => `${listId}-opt-${i}`;

  const slash = value.startsWith("/");
  const query = slash ? value.slice(1) : value;

  const ranked = useMemo<Option[] | null>(() => {
    if (!query.trim()) return null;
    return MODULES.map((m) => ({ module: m, match: rankItem(query, t(m.label), t(m.desc)) }))
      .filter((x) => x.match)
      .sort((a, b) => b.match!.score - a.match!.score)
      .map((x) => ({ kind: "module", module: x.module, hits: x.match!.hits }));
  }, [query, t]);

  const sections: Section[] = slash
    ? ranked
      ? [{ title: t("search.count", { count: ranked.length }), showGroup: true, options: ranked }]
      : MODULE_GROUPS.map((g) => ({
          title: t(g.label),
          options: MODULES.filter((m) => m.group === g.id).map((m) => ({ kind: "module", module: m, hits: [] })),
        }))
    : [
        // Matching functions first (Enter opens the best one), then "search all functions for this text".
        ...(ranked?.length ? [{ title: t("search.suggest"), showGroup: true, options: ranked.slice(0, SUGGESTIONS) }] : []),
        { options: [{ kind: "slash" }] },
      ];
  const options = sections.flatMap((s) => s.options);
  const current = Math.min(active, options.length - 1);

  /** Switch to function mode, keeping any text already typed ("nhap" → "/nhap"). */
  const focusFunctions = () => {
    setValue((v) => (v.startsWith("/") ? v : `/${v.trim()}`));
    setActive(0);
    setOpen(true);
    inputRef.current?.focus();
  };

  // "/" outside a text field, or Ctrl+K anywhere, jumps into function search.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const ctrlK = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k";
      const slashKey = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable(e.target);
      if (!ctrlK && !slashKey) return;
      e.preventDefault();
      focusFunctions();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Click outside closes (the text is kept, like VS Code's quick open).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(optionId(current))?.scrollIntoView({ block: "nearest" });
  });

  const choose = (o: Option | undefined) => {
    if (!o) return;
    if (o.kind === "slash") {
      focusFunctions();
      return;
    }
    if (!isBuilt(o.module.id)) return; // chưa phát triển: chỉ hiện, không mở
    onOpen(o.module.id);
    setValue("");
    setOpen(false);
    inputRef.current?.blur();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        e.preventDefault();
        setOpen(true);
        const n = options.length;
        if (n) setActive((current + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
        break;
      }
      case "Enter":
        e.preventDefault();
        choose(options[current]);
        break;
      case "Escape":
        e.preventDefault();
        if (value) {
          setValue("");
          setActive(0);
        } else {
          setOpen(false);
          inputRef.current?.blur();
        }
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  };

  let index = -1; // running option index across sections

  return (
    <div ref={rootRef} className="relative w-[clamp(200px,30vw,440px)]">
      <label className="relative block">
        <ScanSearch
          size={16}
          className={`pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 transition-colors ${open ? "text-gold-deep" : "text-white/75"}`}
        />
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options[current] ? optionId(current) : undefined}
          aria-label={t("titlebar.search")}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={open ? t("search.focused") : t("titlebar.search")}
          spellCheck={false}
          autoComplete="off"
          className={`h-8 w-full rounded-md pr-9 pl-9 text-sm outline-none transition-colors select-text ${
            open
              ? "bg-paper text-ink ring-2 ring-gold/70 placeholder:text-stone-400"
              : "bg-white/15 text-white placeholder:text-white/75 hover:bg-white/20"
          }`}
        />
        {!open && !value && (
          <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-white/35 px-1.5 font-sans text-[11px] leading-4 text-white/80">
            /
          </kbd>
        )}
      </label>

      {open && (
        <div
          data-tauri-drag-region="false"
          className="animate-popover-in absolute top-full left-1/2 z-50 mt-2 w-[min(600px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-paper text-ink shadow-[0_24px_60px_-20px_rgb(19_41_75/0.5)]"
        >
          <ul id={listId} role="listbox" aria-label={t("search.functions")} className="max-h-[min(62vh,460px)] overflow-y-auto p-1.5">
            {sections.map((s, si) => (
              <li key={si} role="presentation">
                {s.title && (
                  <p className="px-3 pt-2.5 pb-1 text-[11px] font-semibold tracking-[0.14em] text-gold-deep uppercase">{s.title}</p>
                )}
                <ul role="presentation">
                  {s.options.map((o) => {
                    index += 1;
                    const i = index;
                    return (
                      <li
                        key={o.kind === "slash" ? "slash" : o.module.id}
                        id={optionId(i)}
                        role="option"
                        aria-selected={i === current}
                        aria-disabled={o.kind === "module" && !isBuilt(o.module.id)}
                        onMouseMove={() => i !== current && setActive(i)}
                        onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                        onClick={() => choose(o)}
                        className={`relative flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${i === current ? "bg-ivory" : ""}`}
                      >
                        {i === current && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-gold" />}
                        {o.kind === "slash" ? <SlashRow text={value.trim()} /> : <ModuleRow module={o.module} hits={o.hits} showGroup={s.showGroup} />}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>

          {slash && ranked?.length === 0 && (
            <p className="px-4 pt-2 pb-8 text-center text-sm text-stone-500">{t("search.empty", { query: query.trim() })}</p>
          )}
          {!slash && value.trim() && <p className="border-t border-line px-4 py-2.5 text-xs text-stone-500">{t("search.dataSoon")}</p>}

          <div className="flex items-center gap-4 border-t border-line bg-ivory/60 px-4 py-2 text-[11px] text-stone-500">
            <span className="flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> {t("search.keys.move")}
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Enter</Kbd> {t("search.keys.open")}
            </span>
            <span className="flex items-center gap-1">
              <Kbd>Esc</Kbd> {t("search.keys.close")}
            </span>
            <span className="ml-auto flex items-center gap-1">
              <Kbd>/</Kbd>
              <span>·</span>
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function SlashRow({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-paper text-sm font-semibold text-gold-deep">
        /
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{text ? `/${text}` : t("search.functions")}</span>
        <span className="block truncate text-xs text-stone-500">{text ? t("search.slashAll", { query: text }) : t("search.slash")}</span>
      </span>
    </>
  );
}

function ModuleRow({ module: m, hits, showGroup }: { module: ModuleInfo; hits: number[]; showGroup?: boolean }) {
  const { t } = useTranslation();
  const soon = !isBuilt(m.id);
  return (
    <>
      <m.icon size={28} className={`shrink-0 ${soon ? "opacity-45 grayscale" : ""}`} />
      <span className={`min-w-0 flex-1 ${soon ? "opacity-55" : ""}`}>
        <span className="block truncate text-sm font-medium">
          <Highlight text={t(m.label)} hits={hits} />
        </span>
        <span className="block truncate text-xs text-stone-500">{t(m.desc)}</span>
      </span>
      {soon && <span className="shrink-0 rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600 uppercase">{t("start.notBuilt")}</span>}
      {showGroup && (
        <span className="shrink-0 text-[10px] font-medium tracking-[0.12em] text-stone-400 uppercase">{t(GROUP_LABEL[m.group])}</span>
      )}
    </>
  );
}

/** Label with the matched characters in bold gold. */
function Highlight({ text, hits }: { text: string; hits: number[] }) {
  if (hits.length === 0) return <>{text}</>;
  const hit = new Set(hits);
  const parts: ReactNode[] = [];
  let buf = "";
  let marked = false;
  const flush = () => {
    if (!buf) return;
    parts.push(
      marked ? (
        <mark key={parts.length} className="bg-transparent font-bold text-gold-deep">
          {buf}
        </mark>
      ) : (
        buf
      ),
    );
    buf = "";
  };
  Array.from(text.normalize("NFC")).forEach((c, i) => {
    if (hit.has(i) !== marked) {
      flush();
      marked = !marked;
    }
    buf += c;
  });
  flush();
  return <>{parts}</>;
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-line bg-paper px-1.5 font-sans text-[10px] leading-4 font-medium text-stone-600">{children}</kbd>
  );
}
