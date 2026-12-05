import { localTimeNow } from "../../libs/transactionTime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import PageStatus from "../../components/ui/PageStatus";
import { useToast } from "../../components/ui/Toast";
import useConfirm from "../../components/ui/useConfirm";
import { useAuth } from "../auth/lib/AuthProvider";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { suppliersApi } from "../partners/actions/partners";
import type { Supplier } from "../partners/lib/types";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType } from "../priceList/lib/types";
import { inspectPrinting, isDesktop, sendPrint } from "../printing/lib/printing";
import { allocateCodes, markTagsPrinted, productGroupsApi, unitsApi } from "../products/actions/catalog";
import type { Product, ProductGroup, Unit } from "../products/lib/types";
import { card } from "../sales/components/ui";
import { fmtExact } from "../sales/lib/format";
import { fetchWarehouses } from "../warehouses/actions/warehouses";
import type { Warehouse } from "../warehouses/lib/types";
import { createReceipt } from "./actions/receipts";
import LinePanel from "./components/LinePanel";
import ReceiptActions, { type ReceiptAction } from "./components/ReceiptActions";
import ReceiptBar, { type ReceiptHead } from "./components/ReceiptBar";
import ReceiptLines from "./components/ReceiptLines";
import ReceiptSearch from "./components/ReceiptSearch";
import SupplierPanel from "./components/SupplierPanel";
import { blankLine, lineOf, newKey, today, totalsOf } from "./lib/receipt";
import type { LineDraft, Receipt } from "./lib/types";

/** Một phiếu tối đa 500 món (như server). */
const MAX_LINES = 500;

const EMPTY_HEAD: ReceiptHead = { branchId: "", warehouseId: "", date: "", note: "" };

/**
 * Nhập hàng: lập phiếu nhập, mỗi dòng là một món hàng mới, lưu là tạo hàng và nhập thẳng vào kho.
 * Bố cục như Mua bán, nhưng thay ô quét mã bằng panel nhập ở dưới bảng:
 *   ┌ Phiếu nhập · Ngày · Người lập ┐┌ Chi nhánh · Kho nhập ┐┌ Ghi chú ┐
 *   ┌ bảng các món của phiếu ──────────────────────────┐ ┌ Tổng hợp ──────┐
 *   │                                                   │ │ Phải trả NCC   │
 *   ├ panel nhập: Thông tin chính | mở rộng | Thêm ─────┤ │ NCC · TM · CK  │
 *   [Phiếu mới / Lưu phiếu] [Tìm phiếu] | [In tem] ……………… [Hủy phiếu]
 * "Tìm phiếu" (F12) chuyển sang trang tìm kiếm phiếu trong cùng tab (components/ReceiptSearch).
 */
export default function Receipts() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { selected: headerBranch, branches } = useBranch();

  const [groups, setGroups] = useState<ProductGroup[]>([]);
  const [goldTypes, setGoldTypes] = useState<GoldType[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");

  /** idle: chưa lập phiếu (trống, hoặc đang xem phiếu đã lưu). new: đang lập phiếu mới. */
  const [mode, setMode] = useState<"idle" | "new">("idle");
  const [head, setHead] = useState<ReceiptHead>(EMPTY_HEAD);
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [draft, setDraft] = useState<LineDraft>(() => blankLine());
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [supplierId, setSupplierId] = useState("");
  const [cash, setCash] = useState(0);
  const [transfer, setTransfer] = useState(0);
  /** Phiếu vừa lưu / vừa mở: hiện chỉ đọc khi idle, in được tem. */
  const [saved, setSaved] = useState<Receipt | null>(null);
  const [saving, setSaving] = useState(false);
  /** Đang xin cấp mã cho món vừa bấm Thêm. */
  const [adding, setAdding] = useState(false);
  const [printing, setPrinting] = useState(false);
  /** entry: màn lập / xem phiếu. search: trang tìm phiếu (cùng tab). */
  const [screen, setScreen] = useState<"entry" | "search">("entry");
  const [confirmCancel, setConfirmCancel] = useConfirm([mode]);

  const rootRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const focusName = () => requestAnimationFrame(() => nameRef.current?.focus());

  const loaded = useRef(false);
  const load = useCallback(async () => {
    try {
      const [g, gt, u, s, w] = await Promise.all([productGroupsApi.list(), goldTypesApi.list(), unitsApi.list(), suppliersApi.list(), fetchWarehouses()]);
      setGroups(g);
      setGoldTypes(gt);
      setUnits(u);
      setSuppliers(s);
      setWarehouses(w);
      loaded.current = true;
      setStatus("ready");
    } catch (err) {
      if (loaded.current) toast.error(errorText(err, t));
      else {
        setLoadError(errorText(err, t));
        setStatus("error");
      }
    }
  }, [t, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const editing = mode === "new";
  // Đang xem phiếu đã lưu thì hiện số liệu của phiếu đó.
  const view = !editing && saved;
  const shownHead: ReceiptHead = view ? { transactionTime: saved.transactionTime, employeeId: saved.employeeId, employeeName: saved.employeeName, branchId: saved.branchId, warehouseId: saved.warehouseId, date: saved.receiptDate, note: saved.note ?? "" } : head;
  const shownLines = useMemo(() => (editing ? lines : (saved?.lines ?? []).map(lineOf)), [editing, lines, saved]);
  const totals = useMemo(() => totalsOf(shownLines), [shownLines]);
  const branchSuppliers = suppliers.filter((s) => s.branchId === shownHead.branchId && (s.active || s.id === (view ? saved.supplierId : supplierId)));

  const firstStore = (branchId: string) => warehouses.find((w) => w.branchId === branchId && w.active)?.id ?? "";
  const lineDefaults = (): Partial<LineDraft> => ({
    goldTypeId: goldTypes.find((g) => g.active)?.id ?? "",
    unitId: units.find((u) => u.active)?.id ?? "",
  });

  const startNew = () => {
    const usable = branches.filter((b) => b.active);
    const branchId = usable.find((b) => b.id === headerBranch?.id)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? "";
    setHead({ branchId, warehouseId: firstStore(branchId), date: today(), transactionTime: localTimeNow(), note: "" });
    setLines([]);
    setDraft(blankLine(lineDefaults()));
    setEditingKey(null);
    setSupplierId(suppliers.find(s => s.branchId === branchId && s.active)?.id ?? "");
    setCash(0);
    setTransfer(0);
    setSaved(null);
    setMode("new");
    focusName();
  };

  const onHead = (patch: Partial<ReceiptHead>) =>
    setHead((h) => {
      const next = { ...h, ...patch };
      // Kho và nhà cung cấp thuộc chi nhánh: đổi chi nhánh thì chọn lại.
      if (patch.branchId !== undefined && patch.branchId !== h.branchId) {
        next.warehouseId = firstStore(patch.branchId);
        setSupplierId(suppliers.find(s => s.branchId === patch.branchId && s.active)?.id ?? "");
      }
      return next;
    });

  /**
   * Thêm món đang nhập (qty > 1: từng ấy bản sao) hoặc cập nhật dòng đang sửa.
   * Mã hàng / mã vạch bỏ trống được server cấp ngay lúc này (không trùng hàng trong chi nhánh và các dòng của phiếu);
   * nhiều bản sao thì mỗi món một cặp mã riêng.
   */
  const submitLine = async (qty: number) => {
    if (adding) return;
    const n = editingKey ? 1 : qty;
    const typedCode = n === 1 ? draft.code.trim().toUpperCase() : "";
    const typedBarcode = n === 1 ? draft.barcode.trim() : "";
    let pairs: { code: string; barcode: string }[] = [];
    if (!typedCode || !typedBarcode) {
      const others = lines.filter((l) => l.key !== editingKey);
      setAdding(true);
      try {
        pairs = await allocateCodes(
          head.branchId,
          draft.groupId,
          n,
          [...others.map((l) => l.code), typedCode].filter(Boolean),
          [...others.map((l) => l.barcode), typedBarcode].filter(Boolean),
        );
      } catch (err) {
        toast.error(errorText(err, t));
        return;
      } finally {
        setAdding(false);
      }
    }
    const made = Array.from({ length: n }, (_, i) => ({
      ...draft,
      key: editingKey ?? newKey(),
      code: typedCode || pairs[i].code,
      barcode: typedBarcode || pairs[i].barcode,
    }));
    if (editingKey) setLines((ls) => ls.map((l) => (l.key === editingKey ? made[0] : l)));
    else setLines((ls) => [...ls, ...made]);
    if (n > 1) toast.success(t("receipts.panel.addedMany", { count: n }), { description: `${made[0].code} … ${made[n - 1].code}` });
    // Món kế tiếp: giữ nhóm, tuổi vàng, đơn vị, tiền công.
    setDraft(blankLine(editingKey ? (lines[lines.length - 1] ?? lineDefaults()) : draft));
    setEditingKey(null);
    focusName();
  };

  // Làm mới: xóa món đang nhập (giữ nhóm, tuổi vàng, đơn vị); đang sửa dòng thì thôi sửa.
  const resetDraft = () => {
    setDraft(blankLine(editingKey ? (lines[lines.length - 1] ?? lineDefaults()) : draft));
    setEditingKey(null);
    focusName();
  };

  const selectLine = (key: string) => {
    const line = lines.find((l) => l.key === key);
    if (!line) return;
    setDraft({ ...line });
    setEditingKey(key);
    focusName();
  };

  const removeLine = (key: string) => {
    setLines((ls) => ls.filter((l) => l.key !== key));
    if (editingKey === key) {
      setDraft(blankLine(lineDefaults()));
      setEditingKey(null);
    }
  };

  const save = async () => {
    if (!head.warehouseId) return toast.warning(t("receipts.save.noWarehouse"));
    if (lines.length === 0) return toast.warning(t("receipts.save.empty"));
    if (editingKey) return toast.warning(t("receipts.save.editing"), { description: t("receipts.save.pendingDesc") });
    if (draft.name.trim() || draft.totalWeight > 0) return toast.warning(t("receipts.save.pending"), { description: t("receipts.save.pendingDesc") });
    if (cash + transfer > totals.cost) return toast.warning(t("receipts.save.overpaid"));
    setSaving(true);
    try {
      const receipt = await createReceipt({
        branchId: head.branchId,
        warehouseId: head.warehouseId,
        supplierId: supplierId || null,
        receiptDate: head.date || null,
        employeeId: head.employeeId,
        transactionTime: null,
        note: head.note.trim() || null,
        cashPaidCost: cash,
        transferPaidCost: transfer,
        lines: lines.map(({ key: _, ...l }) => ({
          ...l,
          code: l.code.trim().toUpperCase(),
          subCode: l.subCode?.trim().toUpperCase() || null,
          barcode: l.barcode.trim(),
          name: l.name.trim(),
          vatName: l.vatName?.trim() || null,
          note: l.note?.trim() || null,
        })),
      });
      setSaved(receipt);
      setMode("idle");
      toast.success(t("receipts.save.done", { no: receipt.receiptNo }), {
        description: t("receipts.save.doneDesc", { count: receipt.lineCount, cost: fmtExact(receipt.totalCost), debt: fmtExact(receipt.debt) }),
      });
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  /** In tem các món của phiếu (mặc định phiếu đang xem); trả về các món đã ghi nhận in, null = không in. */
  const printTags = async (target: Receipt | null = saved): Promise<Product[] | null> => {
    const lines = target?.lines ?? [];
    if (!target || lines.length === 0) return null;
    if (!isDesktop()) {
      toast.warning(t("printing.tags.desktopOnly"));
      return null;
    }
    setPrinting(true);
    try {
      const environment = await inspectPrinting();
      if (!environment.template) {
        toast.warning(t("printing.tags.noTemplate"), { description: environment.directory });
        return null;
      }
      const result = await sendPrint(
        environment,
        lines,
        { suppliers, goldTypes },
        target.receiptNo,
      );
      const location = `${t("printing.tags.template", { template: result.template })} · ${t("printing.tags.csv", { path: result.csvPath })}`;

      // Tem đã in xong mới ghi nhận lần in; lỗi ghi nhận không làm mất kết quả in.
      try {
        const printed = await markTagsPrinted(lines.map((p) => p.id));
        const byId = new Map(printed.map((p) => [p.id, p]));
        setSaved((r) =>
          r && r.id === target.id ? { ...r, lines: r.lines?.map((p) => byId.get(p.id) ?? p) ?? null } : r,
        );
        toast.success(t("receipts.tags.sent", { count: lines.length }), {
          description: location,
        });
        return printed;
      } catch (err) {
        toast.warning(t("printing.tags.markFailed"), {
          description: `${location} · ${errorText(err, t)}`,
        });
      }
    } catch (err) {
      toast.error(t("printing.tags.failed"), {
        description: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setPrinting(false);
    }
    return null;
  };

  /** Mở một phiếu từ trang tìm kiếm: hiện ở màn lập phiếu, chỉ xem. */
  const openReceipt = (r: Receipt) => {
    setSaved(r);
    setMode("idle");
    setScreen("entry");
  };

  const onAction = (a: ReceiptAction) => {
    switch (a) {
      case "new":
        if (editing) return;
        setScreen("entry");
        return startNew();
      case "save":
        return editing && !saving ? void save() : undefined;
      case "list":
        return editing ? undefined : setScreen((s) => (s === "search" ? "entry" : "search"));
      case "printTags":
        return screen === "entry" && !editing && saved && !printing ? void printTags() : undefined;
      case "cancel":
        if (!editing || saving) return;
        // Đã có dòng: hỏi lại một lần.
        if (lines.length > 0 && !confirmCancel) {
          setConfirmCancel(true);
          toast.warning(t("receipts.cancel.confirm", { count: lines.length }));
          return;
        }
        setConfirmCancel(false);
        setMode("idle");
        setLines([]);
        toast.info(t("receipts.cancel.done"));
        return;
    }
  };

  // Phím tắt, như Mua bán. Dựng lại mỗi lần render để thấy trạng thái mới nhất.
  const shortcuts = useRef<Record<string, () => void>>({});
  // Trang tìm kiếm tự bắt F7 (in tem phiếu đang chọn).
  shortcuts.current =
    screen === "search"
      ? { F4: () => onAction("new"), F12: () => onAction("list") }
      : {
          F4: () => onAction("new"),
          F5: () => onAction("save"),
          F7: () => onAction("printTags"),
          F11: () => onAction("cancel"),
          F12: () => onAction("list"),
        };
  useEffect(() => {
    const keys = new Set(["F4", "F5", "F7", "F11", "F12"]);
    const onKey = (e: KeyboardEvent) => {
      if (!keys.has(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
      // Chỉ khi tab này đang hiện (các tab ẩn vẫn được giữ).
      if (rootRef.current?.closest<HTMLElement>("[role=tabpanel]")?.hidden) return;
      e.preventDefault(); // F5 tải lại webview, F11 toàn màn hình, F12 mở devtools.
      setTimeout(() => shortcuts.current[e.key]?.());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (status !== "ready") return <PageStatus status={status} error={loadError} onRetry={() => void load()} />;

  return (
    <div ref={rootRef} className="flex h-full min-h-[640px] min-w-[1180px] flex-col gap-2.5 p-2.5">
      <div className={screen === "entry" ? "contents" : "hidden"}>
      <ReceiptBar
        head={shownHead}
        onHead={onHead}
        receiptNo={view ? saved.receiptNo : null}
        staff={view ? (saved.createdBy ?? "") : editing ? (user?.displayName ?? "") : ""}
        branches={branches}
        warehouses={warehouses}
        locked={!editing}
        branchLocked={lines.length > 0}
      />

      <div className="flex min-h-0 min-w-0 flex-1 gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <section aria-label={t("receipts.lines.title")} className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line px-3">
              <h2 className="text-sm font-semibold text-ink">{t("receipts.lines.title")}</h2>
              {view && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset">{t("receipts.lines.saved")}</span>}
              <span className="flex-1" />
              {editing && <span className="text-[11px] text-stone-400">{t("receipts.lines.clickHint")}</span>}
            </div>
            <ReceiptLines
              lines={shownLines}
              totals={totals}
              groups={groups}
              goldTypes={goldTypes}
              units={units}
              selectedKey={editingKey}
              readOnly={!editing}
              onSelect={selectLine}
              onRemove={removeLine}
            />
          </section>
        </div>

        <fieldset disabled={!editing} className="flex min-h-0 w-[340px] shrink-0 flex-col gap-2.5 overflow-y-auto">
          <SupplierPanel
            totals={totals}
            suppliers={branchSuppliers}
            supplierId={view ? (saved.supplierId ?? "") : supplierId}
            onSupplier={setSupplierId}
            cash={view ? saved.cashPaidCost : cash}
            transfer={view ? saved.transferPaidCost : transfer}
            onCash={setCash}
            onTransfer={setTransfer}
          />
        </fieldset>
      </div>

      {editing && (
        <LinePanel
          draft={draft}
          onDraft={setDraft}
          editing={editingKey !== null}
          others={lines.filter((l) => l.key !== editingKey)}
          room={MAX_LINES - lines.length}
          groups={groups}
          goldTypes={goldTypes}
          units={units}
          onSubmit={(qty) => void submitLine(qty)}
          busy={adding}
          onReset={resetDraft}
          nameRef={nameRef}
        />
      )}

      <ReceiptActions editing={editing} hasSaved={saved !== null} saving={saving} printing={printing} onAction={onAction} />
      </div>

      <ReceiptSearch
        active={screen === "search"}
        branchId={headerBranch?.id ?? null}
        warehouses={warehouses}
        suppliers={suppliers}
        groups={groups}
        goldTypes={goldTypes}
        units={units}
        printing={printing}
        onPrintTags={printTags}
        onOpen={openReceipt}
        onNew={() => onAction("new")}
        onBack={() => setScreen("entry")}
      />
    </div>
  );
}
