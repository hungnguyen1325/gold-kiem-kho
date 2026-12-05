import { useEffect, useRef, useState } from "react";
import { CornerDownLeft, History, LoaderCircle, Printer, ScanBarcode, Tag, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "../../components/ui/Toast";
import { ApiError } from "../../libs/api";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { suppliersApi } from "../partners/actions/partners";
import type { Supplier } from "../partners/lib/types";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType } from "../priceList/lib/types";
import { inspectPrinting, isDesktop, sendPrint } from "../printing/lib/printing";
import { markTagsPrinted } from "../products/actions/catalog";
import { fmtDateTime } from "../products/lib/catalog";
import type { Product } from "../products/lib/types";
import { lookupProduct } from "../sales/actions/sales";
import { fmtMoney, fmtWeight } from "../sales/lib/format";

/** Món vừa in gần đây (trong phiên), mới nhất trước. */
const HISTORY_MAX = 30;

/**
 * "In lại tem": một cửa sổ để gõ / quét mã hàng hoặc mã vạch → món hiện vào danh sách chờ in →
 * In tem (F7) gửi cả danh sách sang BarTender và ghi nhận lần in. Tra trong chi nhánh đang chọn trên header
 * (chưa chọn: chi nhánh chính).
 */
export default function Relabel() {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();
  const [code, setCode] = useState("");
  const [looking, setLooking] = useState(false);
  const [queue, setQueue] = useState<Product[]>([]);
  const [history, setHistory] = useState<Product[]>([]);
  const [printing, setPrinting] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [goldTypes, setGoldTypes] = useState<GoldType[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const usable = branches.filter((b) => b.active);
  const branch = usable.find((b) => b.id === headerBranch?.id) ?? usable.find((b) => b.main) ?? usable[0] ?? null;

  useEffect(() => {
    void (async () => {
      try {
        const [s, g] = await Promise.all([suppliersApi.list(), goldTypesApi.list()]);
        setSuppliers(s);
        setGoldTypes(g);
      } catch (e) {
        toast.error(errorText(e, t));
      }
    })();
    inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const karat = (p: Product) => goldTypes.find((g) => g.id === p.goldTypeId)?.code ?? "—";

  const add = async () => {
    const value = code.trim();
    if (!value || looking) return;
    if (!branch) return void toast.warning(t("relabel.noBranch"));
    setLooking(true);
    try {
      const p = await lookupProduct(branch.id, value);
      if (queue.some((x) => x.id === p.id)) {
        toast.info(t("relabel.already", { code: p.code }));
      } else {
        setQueue((q) => [p, ...q]);
        if (p.status === "SOLD") toast.warning(t("relabel.soldWarn", { code: p.code }), { description: p.name });
        else if (p.status === "DRAFT") toast.warning(t("relabel.draftWarn", { code: p.code }), { description: p.name });
      }
      setCode("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) toast.error(t("relabel.notFound", { code: value }), { description: t("relabel.notFound.desc") });
      else toast.error(errorText(e, t));
      requestAnimationFrame(() => inputRef.current?.select());
    } finally {
      setLooking(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const print = async () => {
    if (!queue.length || printing) return;
    if (!isDesktop()) return void toast.warning(t("printing.tags.desktopOnly"));
    const items = [...queue].reverse(); // in theo thứ tự đã quét
    setPrinting(true);
    try {
      const environment = await inspectPrinting();
      if (!environment.template) {
        toast.warning(t("printing.tags.noTemplate"), { description: environment.directory });
        return;
      }
      const result = await sendPrint(environment, items, { suppliers, goldTypes });
      const location = `${t("printing.tags.template", { template: result.template })} · ${t("printing.tags.csv", { path: result.csvPath })}`;
      let done = items;
      try {
        done = await markTagsPrinted(items.map((p) => p.id));
        toast.success(t("relabel.printed", { count: items.length }), { description: location });
      } catch (err) {
        toast.warning(t("printing.tags.markFailed"), { description: `${location} · ${errorText(err, t)}` });
      }
      setQueue([]);
      setHistory((h) => [...[...done].reverse(), ...h.filter((x) => !done.some((d) => d.id === x.id))].slice(0, HISTORY_MAX));
    } catch (err) {
      toast.error(t("printing.tags.failed"), { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setPrinting(false);
      inputRef.current?.focus();
    }
  };

  // F7: in tem (khi tab này đang hiện).
  const printRef = useRef(print);
  printRef.current = print;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F7" || e.ctrlKey || e.altKey || e.metaKey) return;
      if (rootRef.current?.closest<HTMLElement>("[role=tabpanel]")?.hidden) return;
      e.preventDefault();
      void printRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const th = "sticky top-0 z-10 border-b border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase";
  const td = "border-b border-line/60 px-2 py-1.5 whitespace-nowrap";
  const num = "text-right tabular-nums";

  const rows = (list: Product[], removable: boolean) =>
    list.map((p, i) => (
      <tr key={p.id} className={i % 2 ? "bg-ivory/30" : "bg-white"}>
        <td className={`${td} font-semibold tracking-wide tabular-nums`}>{p.code}</td>
        <td className={`${td} text-stone-600 tabular-nums`}>{p.barcode}</td>
        <td className={`${td} max-w-[220px] truncate font-medium text-ink`} title={p.name}>
          {p.name}
        </td>
        <td className={`${td} font-semibold text-gold-deep`}>{karat(p)}</td>
        <td className={`${td} ${num}`}>{fmtWeight(p.totalWeight)}</td>
        <td className={`${td} ${num} text-stone-500`}>{p.stoneWeight ? fmtWeight(p.stoneWeight) : ""}</td>
        <td className={`${td} ${num}`}>{p.laborFee ? fmtMoney(p.laborFee) : ""}</td>
        <td className={td}>
          <span
            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
              p.status === "IN_STOCK" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : p.status === "SOLD" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-stone-50 text-stone-600 ring-stone-200"
            }`}
          >
            {t(`relabel.status.${p.status}`)}
          </span>
        </td>
        <td className={`${td} text-stone-500 tabular-nums`}>{p.tagPrintedAt ? fmtDateTime(p.tagPrintedAt) : t("relabel.never")}</td>
        <td className={`${td} w-8 px-1 text-center`}>
          {removable && (
            <button
              type="button"
              aria-label={t("relabel.remove")}
              title={t("relabel.remove")}
              onClick={() => setQueue((q) => q.filter((x) => x.id !== p.id))}
              className="rounded p-1 text-stone-400 outline-none hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-red-200"
            >
              <X size={14} />
            </button>
          )}
        </td>
      </tr>
    ));

  const head = (
    <thead>
      <tr>
        <th className={`${th} text-left`}>{t("products.col.code")}</th>
        <th className={`${th} text-left`}>{t("products.col.barcode")}</th>
        <th className={`${th} text-left`}>{t("products.col.name")}</th>
        <th className={`${th} text-left`}>{t("products.col.karat")}</th>
        <th className={`${th} text-right`}>{t("products.col.total")}</th>
        <th className={`${th} text-right`}>{t("products.col.stone")}</th>
        <th className={`${th} text-right`}>{t("products.col.labor")}</th>
        <th className={`${th} text-left`}>{t("relabel.col.status")}</th>
        <th className={`${th} text-left`}>{t("relabel.col.lastPrint")}</th>
        <th className={th} />
      </tr>
    </thead>
  );

  return (
    <div ref={rootRef} className="flex h-full min-h-[560px] items-start justify-center overflow-auto bg-ivory/40 p-6">
      <section
        role="dialog"
        aria-labelledby="relabel-title"
        className="flex max-h-full w-full max-w-[980px] flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-[0_24px_60px_-28px_rgb(19_41_75/0.45)]"
      >
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-gold/20 text-gold-deep">
            <Tag size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 id="relabel-title" className="text-base font-semibold text-ink">
              {t("relabel.title")}
            </h1>
            <p className="text-xs text-stone-500">{t("relabel.subtitle")}</p>
          </div>
          {branch && <span className="rounded-full bg-ivory px-2.5 py-1 text-xs font-medium text-stone-600 ring-1 ring-line">{branch.name}</span>}
        </header>

        <div className="border-b border-line px-5 py-4">
          <label htmlFor="relabel-code" className="mb-1.5 block text-xs font-medium text-stone-600">
            {t("relabel.code")}
          </label>
          <div className="flex gap-2">
            <div className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-md border-2 border-gold/50 bg-white px-3 transition-colors focus-within:border-gold focus-within:ring-4 focus-within:ring-gold/20">
              {looking ? <LoaderCircle size={22} className="animate-spin text-gold-deep" /> : <ScanBarcode size={22} className="text-gold-deep" />}
              <input
                id="relabel-code"
                ref={inputRef}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void add();
                  } else if (e.key === "Escape") setCode("");
                }}
                autoComplete="off"
                spellCheck={false}
                placeholder={t("relabel.placeholder")}
                className="h-full min-w-0 flex-1 bg-transparent text-base font-semibold tracking-wide text-ink uppercase tabular-nums outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-stone-400 placeholder:normal-case"
              />
              <span className="flex items-center gap-1 text-xs text-stone-400">
                <CornerDownLeft size={13} /> Enter
              </span>
            </div>
          </div>
        </div>

        <div className="flex min-h-[180px] flex-1 flex-col overflow-hidden">
          <div className="flex h-9 shrink-0 items-center gap-2 px-5">
            <h2 className="text-sm font-semibold text-ink">{t("relabel.queue")}</h2>
            <span className="text-xs text-stone-500">{t("relabel.count", { count: queue.length })}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-auto px-5">
            {queue.length === 0 ? (
              <p className="flex h-full min-h-[120px] items-center justify-center rounded-lg border border-dashed border-line text-sm text-stone-500">{t("relabel.empty")}</p>
            ) : (
              <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-lg border border-line text-sm">
                {head}
                <tbody>{rows(queue, true)}</tbody>
              </table>
            )}
          </div>

          {history.length > 0 && (
            <div className="mt-3 shrink-0 px-5">
              <div className="flex h-8 items-center gap-1.5 text-stone-500">
                <History size={14} />
                <h2 className="text-xs font-semibold tracking-wide uppercase">{t("relabel.history")}</h2>
              </div>
              <div className="max-h-[180px] overflow-auto">
                <table className="w-full border-separate border-spacing-0 overflow-hidden rounded-lg border border-line text-sm opacity-80">
                  {head}
                  <tbody>{rows(history, false)}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <footer className="mt-3 flex items-center gap-2 border-t border-line bg-ivory/40 px-5 py-3">
          <button
            type="button"
            disabled={!queue.length || printing}
            onClick={() => setQueue([])}
            className="flex h-9 items-center gap-1.5 rounded-md border border-line bg-white px-3 text-sm font-medium text-stone-600 outline-none hover:text-red-600 focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-40"
          >
            <Trash2 size={14} />
            {t("relabel.clear")}
          </button>
          <span className="flex-1" />
          <button
            type="button"
            disabled={!queue.length || printing}
            onClick={() => void print()}
            title={`${t("relabel.print")} (F7)`}
            className="flex h-9 min-w-[150px] items-center justify-center gap-2 rounded-md bg-gold px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] outline-none hover:bg-[#ecbd5a] focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
          >
            {printing ? <LoaderCircle size={16} className="animate-spin" /> : <Printer size={16} />}
            {t("relabel.printCount", { count: queue.length })}
            <kbd className="rounded bg-ink/10 px-1 text-[10px] font-semibold">F7</kbd>
          </button>
        </footer>
      </section>
    </div>
  );
}
