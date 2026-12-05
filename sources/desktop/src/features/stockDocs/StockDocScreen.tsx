import { localTimeNow } from "../../libs/transactionTime";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, ClipboardCheck, PackageMinus, X, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import ComboInput, { type ComboOption } from "../../components/ui/ComboInput";
import { useToast } from "../../components/ui/Toast";
import { ApiError } from "../../libs/api";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { suppliersApi } from "../partners/actions/partners";
import type { Supplier } from "../partners/lib/types";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType } from "../priceList/lib/types";
import EmployeeSelect from "../employees/components/EmployeeSelect";
import { productGroupsApi, productsApi } from "../products/actions/catalog";
import type { Product, ProductGroup } from "../products/lib/types";
import { lookupProduct } from "../sales/actions/sales";
import ScanBar from "../sales/components/ScanBar";
import { card, inputBase } from "../sales/components/ui";
import { fmtMoney, fmtWeight } from "../sales/lib/format";
import { localToday } from "../sales/lib/invoice";
import { fetchWarehouses } from "../warehouses/actions/warehouses";
import type { Warehouse } from "../warehouses/lib/types";
import {
  createStockDoc,
  deleteStockDoc,
  ISSUE_REASONS,
  type IssueReason,
  type StockDoc,
  type StockDocKind,
  type StocktakeResult,
} from "./actions/stockDocs";
import DocActions, { useDocShortcuts } from "./components/DocActions";
import StockDocSearch from "./components/StockDocSearch";
import { RESULT_TONE } from "./lib/tones";

/** Một món trên phiếu. warehouseId: kho trước khi xuất / chuyển, hoặc kho trên sổ khi kiểm. */
interface Item {
  product: Product;
  warehouseId: string | null;
  result: StocktakeResult | null;
  capitalCost: number;
}

interface Draft {
  id?: string;
  docNo: string;
  branchId: string;
  date: string;
  transactionTime?: string | null;
  reason: IssueReason | "";
  supplierId: string;
  /** Chuyển: kho nhận. Kiểm: kho kiểm ("" = mọi kho). */
  warehouseId: string;
  groupId?: string;
  employeeId?: string;
  employeeName?: string | null;
  note: string;
  items: Item[];
  /** Phiếu kiểm đã lưu: số liệu server đối chiếu. */
  counts?: { expected: number; found: number; missing: number; extra: number };
  createdBy?: string | null;
}

const blankDraft = (): Draft => ({ docNo: "", branchId: "", date: "", transactionTime: "", reason: "", supplierId: "", warehouseId: "", note: "", items: [] });

/** Phiếu đã lưu (kèm dòng) như màn lập phiếu hiện. */
export function draftOf(d: StockDoc): Draft {
  return {
    id: d.id,
    docNo: d.docNo,
    branchId: d.branchId,
    date: d.date,
    transactionTime: d.transactionTime,
    reason: d.reason ?? "",
    supplierId: d.supplierId ?? "",
    warehouseId: d.warehouseId ?? "",
    groupId: d.groupId ?? "",
    employeeId: d.employeeId ?? "",
    employeeName: d.employeeName,
    note: d.note ?? "",
    items: (d.lines ?? []).map((l) => ({
      product: l.product,
      warehouseId: l.warehouseId,
      result: l.result,
      capitalCost: Number(l.capitalCost ?? l.product.capitalCost ?? 0),
    })),
    counts:
      d.expectedCount == null
        ? undefined
        : { expected: d.expectedCount, found: d.foundCount ?? 0, missing: d.missingCount ?? 0, extra: d.extraCount ?? 0 },
    createdBy: d.createdBy,
  };
}

const ICON: Record<StockDocKind, LucideIcon> = { issue: PackageMinus, transfer: ArrowLeftRight, stocktake: ClipboardCheck };

/**
 * Màn lập phiếu kho, cùng bố cục với màn bán hàng nhưng không có doanh thu:
 *   ┌ Phiếu: số · ngày · (lý do + nhà cung cấp | kho nhận | kho kiểm) · ghi chú ┐
 *   │ Quét tem ──────────────────────────────────────┐ ┌ Tổng hợp ────────┐    │
 *   │ Các món trên phiếu …                     tổng  │ │ số món, TL, vốn  │    │
 *   └ [Thêm mới|Lưu] [Tìm kiếm] [Xóa dòng] …… [Bỏ qua] [Xóa phiếu] ─────────────┘
 * Phiếu đã lưu không sửa: xóa rồi lập lại.
 */
export default function StockDocScreen({ kind }: { kind: StockDocKind }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { selected: headerBranch, branches } = useBranch();
  const [doc, setDoc] = useState<Draft>(blankDraft);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [screen, setScreen] = useState<"entry" | "search">("entry");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [goldTypes, setGoldTypes] = useState<GoldType[]>([]);
  const [groups, setGroups] = useState<ProductGroup[]>([]);

  useEffect(() => { if (kind === "stocktake") void productGroupsApi.list().then(setGroups).catch(e => toast.error(errorText(e, t))); }, [kind, t, toast]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  /** Kiểm kho: các món đang trong kho theo sổ sách (chi nhánh của phiếu). */
  const [book, setBook] = useState<Product[] | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const focusScan = () => requestAnimationFrame(() => scanRef.current?.focus());
  const Icon = ICON[kind];

  useEffect(() => {
    void (async () => {
      try {
        const [w, g] = await Promise.all([fetchWarehouses(), goldTypesApi.list()]);
        setWarehouses(w);
        setGoldTypes(g);
      } catch (e) {
        toast.error(t("stockDoc.loadFailed"), { description: errorText(e, t) });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nhà cung cấp của chi nhánh phiếu (xuất trả NCC).
  useEffect(() => {
    if (kind !== "issue" || !doc.branchId) return;
    let stale = false;
    suppliersApi
      .list({ branchId: doc.branchId })
      .then((list) => !stale && setSuppliers(list))
      .catch(() => !stale && setSuppliers([]));
    return () => {
      stale = true;
    };
  }, [kind, doc.branchId]);

  // Kiểm kho đang lập: tải sổ sách để báo khớp / thừa ngay khi quét.
  useEffect(() => {
    if (kind !== "stocktake" || !editing || !doc.branchId) return;
    let stale = false;
    setBook(null);
    productsApi
      .list({ branchId: doc.branchId, status: "IN_STOCK" })
      .then((list) => !stale && setBook(list))
      .catch((e) => !stale && toast.error(t("stockDoc.loadFailed"), { description: errorText(e, t) }));
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, editing, doc.branchId]);

  const whName = useMemo(() => new Map(warehouses.map((w) => [w.id, w.name])), [warehouses]);
  const gtCode = useMemo(() => new Map(goldTypes.map((g) => [g.id, g.code])), [goldTypes]);
  const branchWarehouses = warehouses.filter((w) => w.branchId === doc.branchId && (w.active || w.id === doc.warehouseId));
  useEffect(() => {
    if (!editing || busy || doc.items.length) return;
    setDoc(d => {
      const warehouseId = d.warehouseId || warehouses.find(w => w.active && w.branchId === d.branchId)?.id || "";
      const groupId = d.groupId || (kind === "stocktake" ? groups[0]?.id : "") || "";
      const reason = d.reason || (kind === "issue" ? ISSUE_REASONS[0] : "");
      const supplierId = d.supplierId || (kind === "issue" && reason === "RETURN_SUPPLIER" ? suppliers.find(s => s.active)?.id : "") || "";
      if (warehouseId === d.warehouseId && groupId === (d.groupId || "") && reason === d.reason && supplierId === d.supplierId) return d;
      return { ...d, warehouseId, groupId, reason, supplierId };
    });
  }, [editing, busy, doc.items.length, doc.branchId, warehouses, groups, suppliers, kind]);
  const supplierOptions = useMemo<ComboOption[]>(() => suppliers.filter((s) => s.active || s.id === doc.supplierId).map((s) => ({ id: s.id, label: s.name, hint: s.code })), [suppliers, doc.supplierId]);

  /** Sổ sách của kho đang kiểm. */
  const expected = useMemo(() => (book ?? []).filter((p) => doc.warehouseId && doc.groupId && p.warehouseId === doc.warehouseId && p.groupId === doc.groupId), [book, doc.warehouseId, doc.groupId]);
  const expectedIds = useMemo(() => new Set(expected.map((p) => p.id)), [expected]);
  const liveResult = (p: Product): StocktakeResult => (expectedIds.has(p.id) ? "FOUND" : "EXTRA");

  const workBranch = () => {
    const usable = branches.filter((b) => b.active);
    return usable.find((b) => b.id === headerBranch?.id)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? "";
  };

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDoc((d) => ({ ...d, [k]: v }));

  const scan = async (code: string) => {
    if (!editing || !doc.branchId) return false;
    if (kind === "stocktake" && (!doc.warehouseId || !doc.groupId || !book)) { toast.warning("Chọn kho, nhóm hàng và chờ tải tồn kho trước khi quét"); return false; }
    try {
      const p = await lookupProduct(doc.branchId, code);
      if (doc.items.some((i) => i.product.id === p.id)) {
        toast.warning(t("stockDoc.scan.duplicate"), { description: `${p.code} · ${p.name}` });
        setSelectedId(p.id);
        return true;
      }
      if (kind !== "stocktake" && p.status !== "IN_STOCK") {
        toast.error(t("stockDoc.scan.notInStock", { code: p.code }), { description: `${p.name} · ${t(`relabel.status.${p.status}`)}` });
        return false;
      }
      if (kind === "transfer" && doc.warehouseId && p.warehouseId === doc.warehouseId) {
        toast.error(t("stockDoc.scan.sameWarehouse", { code: p.code }), { description: whName.get(doc.warehouseId) ?? "" });
        return false;
      }
      if (kind === "stocktake" && !expectedIds.has(p.id)) {
        toast.warning("Mã hàng không thuộc tồn kho và nhóm hàng đang kiểm");
        return false;
        //
        toast.warning(t("stockDoc.scan.notInStock", { code: p.code }), { description: `${p.name} · ${t(`relabel.status.${p.status}`)}` });
      }
      setDoc((d) => ({ ...d, items: [...d.items, { product: p, warehouseId: p.warehouseId, result: null, capitalCost: Number(p.capitalCost) }] }));
      setSelectedId(p.id);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        toast.error(t("sales.scan.notFound", { code }), { description: t("sales.scan.notFound.desc") });
      } else toast.error(errorText(e, t));
      return false;
    }
  };

  const removeLine = (id: string | null) => {
    if (!editing || !id) return;
    setDoc((d) => {
      const i = d.items.findIndex((x) => x.product.id === id);
      const items = d.items.filter((x) => x.product.id !== id);
      setSelectedId((items[i] ?? items[i - 1])?.product.id ?? null);
      return { ...d, items };
    });
  };

  const onNew = () => {
    if (editing || busy) return;
    const branchId = workBranch();
    if (!branchId) return void toast.warning(t("stockDoc.noBranch"));
    setDoc({ ...blankDraft(), branchId, date: localToday(), transactionTime: localTimeNow() });
    setSelectedId(null);
    setEditing(true);
    setScreen("entry");
    focusScan();
  };

  const onCancel = () => {
    if (!editing || busy) return;
    setEditing(false);
    setDoc(saved ?? blankDraft());
    setSelectedId(null);
    toast.info(t("sales.discarded"));
  };

  const onSave = async () => {
    if (!editing || busy) return;
    if (kind === "issue" && !doc.reason) return void toast.warning(t("stockDoc.need.reason"));
    if (kind === "issue" && doc.reason === "RETURN_SUPPLIER" && !doc.supplierId) return void toast.warning(t("stockDoc.need.supplier"));
    if (kind === "transfer" && !doc.warehouseId) return void toast.warning(t("stockDoc.need.toWarehouse"));
    if (kind !== "stocktake" && doc.items.length === 0) return void toast.warning(t("stockDoc.save.empty"));
    if (kind === "transfer") {
      const same = doc.items.find((i) => i.product.warehouseId === doc.warehouseId);
      if (same) return void toast.warning(t("stockDoc.scan.sameWarehouse", { code: same.product.code }), { description: whName.get(doc.warehouseId) ?? "" });
    }
    if (kind === "stocktake" && (!doc.warehouseId || !doc.groupId || !doc.employeeId || !book)) return void toast.warning("Vui lòng chọn kho, nhóm hàng, nhân viên và chờ tải tồn kho");
    setBusy(true);
    try {
      const res = await createStockDoc(kind, {
        branchId: doc.branchId,
        date: doc.date || null,
        transactionTime: null,
        reason: kind === "issue" ? doc.reason || null : null,
        supplierId: kind === "issue" ? doc.supplierId || null : null,
        warehouseId: kind === "issue" ? null : doc.warehouseId || null,
        groupId: kind === "stocktake" ? doc.groupId : undefined,
        employeeId: doc.employeeId,
        note: doc.note.trim() || null,
        productIds: doc.items.map((i) => i.product.id),
      });
      const done = draftOf(res);
      setSaved(done);
      setDoc(done);
      setEditing(false);
      setSelectedId(null);
      toast.success(t("stockDoc.save.done", { no: res.docNo }), {
        description:
          kind === "stocktake"
            ? t("stockDoc.save.stocktake", { found: res.foundCount ?? 0, missing: res.missingCount ?? 0, extra: res.extraCount ?? 0 })
            : t("stockDoc.total", { count: res.lineCount }),
      });
    } catch (e) {
      toast.error(t("stockDoc.save.failed"), { description: errorText(e, t) });
    } finally {
      setBusy(false);
    }
  };

  const onDelete = () => {
    if (editing || !saved?.id || busy) return;
    const { id, docNo } = saved;
    setBusy(true);
    deleteStockDoc(kind, id)
      .then(() => {
        setSaved(null);
        setDoc(blankDraft());
        toast.info(t("stockDoc.deleted"), { description: docNo });
      })
      .catch((e) => toast.error(t("stockDoc.delete.failed"), { description: errorText(e, t) }))
      .finally(() => setBusy(false));
  };

  const openDoc = (d: StockDoc) => {
    const shown = draftOf(d);
    setSaved(shown);
    setDoc(shown);
    setEditing(false);
    setSelectedId(null);
    setScreen("entry");
  };

  useDocShortcuts(
    rootRef,
    screen === "search"
      ? { F4: onNew, F5: () => {}, F8: () => {}, F11: () => {}, F12: () => setScreen("entry") }
      : {
          F4: onNew,
          F5: () => void onSave(),
          F8: () => removeLine(selectedId),
          F11: onCancel,
          F12: () => !editing && !busy && setScreen("search"),
        },
  );

  // ----- số liệu -----
  const items = kind === "stocktake" ? doc.items.filter(i => i.result !== "MISSING") : doc.items;
  const sum = (f: (i: Item) => number) => items.reduce((s, i) => s + f(i), 0);
  const totalWeight = sum((i) => Number(i.product.totalWeight));
  const stoneWeight = sum((i) => Number(i.product.stoneWeight));
  const goldWeight = sum((i) => Number(i.product.goldWeight));
  const capital = sum((i) => i.capitalCost);
  const live = kind === "stocktake" && editing;
  const resultOf = (i: Item): StocktakeResult | null => (live ? (book ? liveResult(i.product) : null) : i.result);
  const counts =
    kind !== "stocktake"
      ? null
      : live
        ? (() => {
            const found = items.filter((i) => expectedIds.has(i.product.id)).length;
            return { expected: expected.length, found, missing: Math.max(0, expected.length - found), extra: items.length - found };
          })()
        : (doc.counts ?? null);
  const missingItems = live
    ? expected.filter((p) => !items.some((i) => i.product.id === p.id))
    : items.filter((i) => i.result === "MISSING").map((i) => i.product);

  const th = "sticky top-0 z-10 border-b border-r border-line bg-ivory px-2 py-1.5 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap text-stone-500 uppercase last:border-r-0";
  const td = "border-b border-r border-line/60 px-2 py-1.5 whitespace-nowrap last:border-r-0";
  const foot = "sticky bottom-0 border-t border-r border-line bg-ivory px-2 py-2 whitespace-nowrap last:border-r-0";
  const num = "text-right tabular-nums";
  const showCapital = kind === "issue";
  const showResult = kind === "stocktake";
  const colCount = 8 + (showCapital ? 1 : 0) + (showResult ? 1 : 0) + (editing ? 1 : 0);
  const fieldBox = `${inputBase} h-8!`;

  return (
    <div ref={rootRef} className="flex h-full min-h-[600px] min-w-[1080px] flex-col gap-2.5 p-2.5">
      <div className={screen === "entry" ? "contents" : "hidden"}>
        {/* 1 · đầu phiếu */}
        <section aria-label={t(`stockDoc.title.${kind}`)} className={`${card} flex shrink-0 flex-wrap items-stretch gap-3 px-3 py-2.5`}>
          <div className={`flex min-w-[170px] items-center gap-2.5 rounded-md px-3 ${editing ? "bg-gold/15" : "bg-ivory/70"}`}>
            <Icon size={22} className="text-gold-deep" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-stone-500 uppercase">{t(`stockDoc.title.${kind}`)}</p>
              <p className="truncate text-sm font-bold tracking-wide text-ink tabular-nums">
                {doc.docNo || (editing ? <span className="font-medium text-stone-500">{t("stockDoc.auto")}</span> : "—")}
              </p>
            </div>
          </div>
          <fieldset disabled={!editing} className="flex min-w-0 flex-1 flex-wrap items-end gap-2.5">
            <Fld label={t("stockDoc.date")} className="w-[150px]">
              <input type="date" value={doc.date} max={localToday()} onChange={(e) => set("date", e.target.value)} className={`${fieldBox} tabular-nums`} />
            </Fld>
            {kind === "issue" && (
              <>
                <Fld label={t("stockDoc.reason")} className="w-[200px]">
                  <select value={doc.reason} onChange={(e) => set("reason", e.target.value as IssueReason | "")} className={fieldBox}>
                    <option value="">{editing ? t("stockDoc.pickReason") : ""}</option>
                    {ISSUE_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {t(`stockDoc.reason.${r}`)}
                      </option>
                    ))}
                  </select>
                </Fld>
                <Fld label={t("stockDoc.supplier")} className="w-[240px]">
                  {editing ? (
                    <ComboInput
                      label={t("stockDoc.supplier")}
                      options={supplierOptions}
                      value={doc.supplierId}
                      onChange={(v) => set("supplierId", v ?? "")}
                      placeholder={t(doc.reason === "RETURN_SUPPLIER" ? "stockDoc.supplierRequired" : "stockDoc.supplierNone")}
                    />
                  ) : (
                    <input readOnly value={suppliers.find((s) => s.id === doc.supplierId)?.name ?? ""} className={fieldBox} />
                  )}
                </Fld>
              </>
            )}
            {kind !== "issue" && (
              <Fld label={t(kind === "transfer" ? "stockDoc.toWarehouse" : "stockDoc.stocktakeWarehouse")} className="w-[220px]">
                <select value={doc.warehouseId} disabled={kind === "stocktake" && doc.items.length > 0} onChange={(e) => set("warehouseId", e.target.value)} className={fieldBox}>
                  <option value="">{editing ? t("stockDoc.pickWarehouse") : ""}</option>
                  {branchWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </Fld>
            )}
            {kind === "stocktake" && <>
              <Fld label="Nhóm hàng" className="w-[180px]">
                <select className={fieldBox} value={doc.groupId ?? ""} disabled={doc.items.length > 0} onChange={e => set("groupId", e.target.value)}>
                  <option value="">{editing ? "Chọn nhóm hàng" : ""}</option>{groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </Fld>

            </>}
            <Fld label="Nhân viên phụ trách" className="w-[200px] shrink-0"><EmployeeSelect value={doc.employeeId} name={doc.employeeName} disabled={!editing || busy} onChange={v => set("employeeId", v)} /></Fld>
            <Fld label={t("stockDoc.note")} className="min-w-[160px] flex-1">
              <input value={doc.note} maxLength={500} onChange={(e) => set("note", e.target.value)} className={fieldBox} />
            </Fld>
          </fieldset>
        </section>

        {/* 2 · các món + tổng hợp */}
        <div className="flex min-h-0 flex-1 gap-2.5">
          {kind === "stocktake" && <section className={`${card} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
            <h2 className="border-b border-line px-3 py-3 text-sm font-semibold">Tồn kho phần mềm · {missingItems.length}</h2>
            <div className="flex-1 overflow-auto"><table className="w-full text-sm"><thead><tr><th className={th}>Mã hàng</th><th className={th}>Tên hàng</th><th className={th}>Trọng lượng</th></tr></thead>
              <tbody>{missingItems.map(p => <tr key={p.id}><td className={td}>{p.code}</td><td className={td}>{p.name}</td><td className={td}>{fmtWeight(Number(p.totalWeight))}</td></tr>)}</tbody></table>
              {!missingItems.length && <p className="p-5 text-sm text-stone-500">{editing && !book ? "Đang tải tồn kho…" : "Không có hàng chờ kiểm trong phạm vi đã chọn"}</p>}
            </div>
          </section>}
          <section aria-label={t("stockDoc.lines")} className={`${card} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden`}>
            {kind === "stocktake" && <h2 className="border-b border-line px-3 py-3 text-sm font-semibold">Tồn kho thực kiểm · {items.length}</h2>}
            <fieldset disabled={!editing || busy} className="contents">
              <ScanBar inputRef={scanRef} onScan={scan} />
            </fieldset>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="h-full w-full border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th className={`${th} w-10 text-center`}>#</th>
                    <th className={`${th} text-left`}>{t("products.col.code")}</th>
                    <th className={`${th} min-w-[180px] text-left`}>{t("sales.col.name")}</th>
                    <th className={`${th} text-left`}>{t("sales.col.karat")}</th>
                    <th className={`${th} text-right`}>{t("sales.col.weight")}</th>
                    <th className={`${th} text-right`}>{t("sales.col.stone")}</th>
                    <th className={`${th} text-right`}>{t("sales.col.gold")}</th>
                    <th className={`${th} text-left`}>{t(kind === "stocktake" ? "stockDoc.col.bookWarehouse" : "stockDoc.col.fromWarehouse")}</th>
                    {showCapital && <th className={`${th} text-right`}>{t("stockDoc.col.capital")}</th>}
                    {showResult && <th className={`${th} text-left`}>{t("stockDoc.col.result")}</th>}
                    {editing && <th className={`${th} w-8`} />}
                  </tr>
                </thead>
                <tbody>
                  {items.map((i, n) => {
                    const p = i.product;
                    const on = p.id === selectedId;
                    const r = resultOf(i);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setSelectedId(p.id)}
                        className={`cursor-default ${on ? "bg-gold/20" : n % 2 ? "bg-ivory/30" : "bg-white"} ${r === "MISSING" ? "text-stone-500" : ""}`}
                      >
                        <td className={`${td} text-center text-stone-400 tabular-nums`}>{n + 1}</td>
                        <td className={`${td} font-semibold tracking-wide tabular-nums`}>{p.code}</td>
                        <td className={`${td} max-w-[280px] truncate font-medium`} title={p.name}>
                          {p.name}
                        </td>
                        <td className={`${td} font-semibold text-gold-deep`}>{gtCode.get(p.goldTypeId) ?? ""}</td>
                        <td className={`${td} ${num}`}>{fmtWeight(Number(p.totalWeight))}</td>
                        <td className={`${td} ${num} text-stone-500`}>{Number(p.stoneWeight) ? fmtWeight(Number(p.stoneWeight)) : ""}</td>
                        <td className={`${td} ${num}`}>{fmtWeight(Number(p.goldWeight))}</td>
                        <td className={`${td} text-stone-600`}>{(i.warehouseId && whName.get(i.warehouseId)) ?? ""}</td>
                        {showCapital && <td className={`${td} ${num}`}>{fmtMoney(i.capitalCost)}</td>}
                        {showResult && (
                          <td className={td}>
                            {r && <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${RESULT_TONE[r]}`}>{t(`stockDoc.result.${r}`)}</span>}
                          </td>
                        )}
                        {editing && (
                          <td className={`${td} px-1 text-center`}>
                            <button
                              type="button"
                              title={t("sales.action.removeLine")}
                              onClick={(e) => {
                                e.stopPropagation();
                                removeLine(p.id);
                              }}
                              className="rounded p-0.5 text-stone-400 outline-none hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-gold/50"
                            >
                              <X size={14} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={colCount} className="py-10 text-center text-sm text-stone-500">
                        {t(editing ? "stockDoc.empty.new" : "stockDoc.empty.idle")}
                      </td>
                    </tr>
                  )}
                  {/* Dòng đệm: dòng tổng luôn nằm ở đáy khung. */}
                  <tr aria-hidden className="h-full">
                    <td colSpan={colCount} className="p-0" />
                  </tr>
                </tbody>
                {items.length > 0 && (
                  <tfoot className="font-semibold text-ink">
                    <tr>
                      <td className={foot} colSpan={4}>
                        {t("stockDoc.total", { count: items.length })}
                      </td>
                      <td className={`${foot} ${num}`}>{fmtWeight(totalWeight)}</td>
                      <td className={`${foot} ${num} text-stone-500`}>{stoneWeight ? fmtWeight(stoneWeight) : ""}</td>
                      <td className={`${foot} ${num}`}>{fmtWeight(goldWeight)}</td>
                      <td className={foot} />
                      {showCapital && <td className={`${foot} ${num}`}>{fmtMoney(capital)}</td>}
                      {showResult && <td className={foot} />}
                      {editing && <td className={foot} />}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          {kind !== "stocktake" && <aside className={`${card} flex w-[300px] shrink-0 flex-col overflow-hidden`}>
            <div className="flex h-9 shrink-0 items-center border-b border-line px-3">
              <h2 className="text-sm font-semibold text-ink">{t("stockDoc.sum.title")}</h2>
            </div>
            <dl className="flex flex-col gap-1.5 px-3 py-2.5 text-sm">
              {counts ? (
                <>
                  <Row label={t("stockDoc.sum.expected")} value={counts.expected} />
                  <Row label={t("stockDoc.result.FOUND")} value={counts.found} tone="text-emerald-700" />
                  <Row label={t("stockDoc.result.MISSING")} value={counts.missing} tone="text-red-700" />
                  <Row label={t("stockDoc.result.EXTRA")} value={counts.extra} tone="text-amber-700" />
                </>
              ) : (
                <>
                  <Row label={t("stockDoc.sum.count")} value={items.length} />
                  <Row label={t("stockDoc.sum.weight")} value={fmtWeight(totalWeight)} />
                  <Row label={t("stockDoc.sum.gold")} value={fmtWeight(goldWeight)} />
                  {showCapital && <Row label={t("stockDoc.col.capital")} value={`${fmtMoney(capital)} đ`} />}
                </>
              )}
            </dl>
            {missingItems.length > 0 && (
              <div className="flex min-h-0 flex-1 flex-col border-t border-line">
                <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] text-red-700 uppercase">{t("stockDoc.missingList", { count: missingItems.length })}</p>
                <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-2 text-xs">
                  {missingItems.map((p) => (
                    <li key={p.id} className="flex gap-2 border-b border-dashed border-line/70 py-1">
                      <span className="font-semibold tracking-wide text-ink tabular-nums">{p.code}</span>
                      <span className="truncate text-stone-600" title={p.name}>
                        {p.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-auto border-t border-line bg-ivory/40 px-3 py-2 text-xs leading-relaxed text-stone-600">{t(`stockDoc.hint.${kind}`)}</p>
          </aside>}
        </div>

        <DocActions
          editing={editing}
          hasSaved={saved !== null && !!doc.id}
          busy={busy}
          onNew={onNew}
          onSave={() => void onSave()}
          onSearch={() => !editing && !busy && setScreen("search")}
          onRemoveLine={() => removeLine(selectedId)}
          onCancel={onCancel}
          onDelete={onDelete}
          deleteLabel={t("stockDoc.action.delete")}
        />
      </div>

      <StockDocSearch
        kind={kind}
        active={screen === "search"}
        branchId={headerBranch?.id ?? null}
        warehouses={warehouses}
        goldTypes={goldTypes}
        onOpen={openDoc}
        onNew={onNew}
        onBack={() => setScreen("entry")}
      />
    </div>
  );
}

function Fld({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      <span className="text-[11px] font-medium tracking-[0.06em] text-stone-500 uppercase">{label}</span>
      {children}
    </label>
  );
}

function Row({ label, value, tone = "text-ink" }: { label: string; value: ReactNode; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-stone-600">{label}</dt>
      <dd className={`font-semibold tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}
