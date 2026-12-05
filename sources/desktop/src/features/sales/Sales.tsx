import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "../../components/ui/Toast";
import { ApiError } from "../../libs/api";
import { useAuth } from "../auth/lib/AuthProvider";
import { useBranch } from "../branches/lib/BranchProvider";
import { errorText } from "../branches/lib/errors";
import { paymentMethodsApi, postingRulesApi } from "../finance/actions/finance";
import type { PaymentMethod, PostingRule } from "../finance/lib/types";
import { customersApi } from "../partners/actions/partners";
import type { Customer as PartnerCustomer } from "../partners/lib/types";
import { goldTypesApi } from "../priceList/actions/goldTypes";
import type { GoldType as CatalogGoldType } from "../priceList/lib/types";
import { fetchWarehouses } from "../warehouses/actions/warehouses";
import type { Warehouse } from "../warehouses/lib/types";
import { deleteInvoice, fetchInvoices, lookupProduct, saveInvoice, type SalesInvoice, type SalesInvoiceInput } from "./actions/sales";
import ActionBar, { type BarAction, type PrintKind, type SalesStatus } from "./components/ActionBar";
import CustomerCard from "./components/CustomerCard";
import DocBar from "./components/DocBar";
import LinesTable from "./components/LinesTable";
import PaymentPanel from "./components/PaymentPanel";
import QuickItems from "./components/QuickItems";
import SalesSearch from "./components/SalesSearch";
import ScanBar from "./components/ScanBar";
import { card } from "./components/ui";
import { computeTotals, type Totals } from "./lib/calc";
import { addCustomer, CUSTOMERS, NO_REFS, setCustomers, type CatalogItem, type QuickItem, type RefOption, type SalesRefs } from "./lib/reference";
import { fmtMoney } from "./lib/format";
import { blankInvoice, invoiceOf, invoiceReducer, invoiceType, localToday, newInvoice } from "./lib/invoice";
import { getGoldType } from "./lib/prices";
import type { Customer, Invoice } from "./lib/types";

/** A customer on file, in the shape the sales screen uses; purchases today come from today's invoices. */
function salesCustomer(c: PartnerCustomer, today: SalesInvoice[]): Customer {
  const mine = today.filter((i) => i.customerId === c.id);
  const last = mine[0]?.createdAt;
  return {
    id: c.id,
    code: c.code,
    name: c.fullName,
    phone: c.phone ?? "",
    idCard: c.idCardNumber ?? undefined,
    birthDate: c.birthDate ?? undefined,
    idIssuedDate: c.idCardIssuedDate ?? undefined,
    address: c.address ?? undefined,
    email: c.email ?? undefined,
    taxCode: c.taxCode ?? undefined,
    note: c.note ?? undefined,
    purchasesToday: mine.length,
    lastPurchase: last ? new Date(last).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) : undefined,
  };
}

const blankToNull = (v: string | undefined) => v?.trim() || null;

/**
 * "HT bán" / "HT mua" from the posting rules marked for selling / buying (default BTS / MTS),
 * banks from the payment methods of kind BANK.
 */
function salesRefs(rules: PostingRule[], methods: PaymentMethod[]): SalesRefs {
  const opt = (r: PostingRule): RefOption => ({ value: r.id, label: `${r.code} · ${r.name}` });
  const sell = rules.filter((r) => r.active && r.useSell);
  const buy = rules.filter((r) => r.active && r.useBuy);
  const banks = methods
    .filter((m) => m.active && m.kind === "BANK")
    .map((m) => ({ value: m.id, label: [m.bankName || m.name, m.accountNumber].filter(Boolean).join(" · ") }));
  return {
    saleMethods: sell.map(opt),
    buyMethods: buy.map(opt),
    banks,
    defaults: {
      saleMethod: sell[0]?.id ?? "",
      buyMethod: buy[0]?.id ?? "",
      bank: banks[0]?.value ?? "",
    },
  };
}

/** A saved invoice may use a method that is no longer offered: keep it in the list so it still shows. */
function withSaved(options: RefOption[], id: string, rules: PostingRule[], methods: PaymentMethod[]): RefOption[] {
  if (!id || options.some((o) => o.value === id)) return options;
  const r = rules.find((x) => x.id === id);
  const m = methods.find((x) => x.id === id);
  const label = r ? `${r.code} · ${r.name}` : m ? [m.bankName || m.name, m.accountNumber].filter(Boolean).join(" · ") : "";
  return label ? [...options, { value: id, label }] : options;
}

/** What the server needs to save the invoice; it recomputes the amounts from the lines. */
function toInput(inv: Invoice, totals: Totals): SalesInvoiceInput {
  return {
    branchId: inv.branchId,
    invoiceDate: inv.date || null,
    customerId: inv.customer?.id ?? null,
    customerName: inv.customer?.name ?? null,
    customerPhone: inv.customer?.phone || null,
    staffName: blankToNull(inv.staff),
    employeeId: inv.employeeId,
    transactionTime: inv.id ? inv.transactionTime || null : null,
    saleRuleId: inv.saleMethod || null,
    buyRuleId: inv.buyMethod || null,
    sellWarehouseId: inv.sellStore || null,
    buyWarehouseId: inv.buyStore || null,
    note: blankToNull(inv.note),
    transferMethodId: totals.transfer > 0 ? inv.bank || null : null,
    discountAmount: totals.discount,
    wastageAmount: totals.wastage,
    transferAmount: totals.transfer,
    lines: inv.lines.map((l) => ({
      kind: l.kind === "sell" ? "SELL" : "BUY",
      productId: l.productId ?? null,
      code: l.code,
      subCode: l.subCode ?? null,
      name: l.name,
      goldTypeCode: getGoldType(l.goldType).label,
      qty: l.qty,
      totalWeight: l.weight,
      stoneWeight: l.stoneWeight,
      price: l.price,
      laborFee: l.labor,
      stoneFee: l.stoneFee,
      note: blankToNull(l.note),
    })),
  };
}

export default function Sales() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { selected: headerBranch, branches } = useBranch();
  const [inv, dispatch] = useReducer(invoiceReducer, undefined, blankInvoice);
  const totals = useMemo(() => computeTotals(inv), [inv]);
  const [status, setStatus] = useState<SalesStatus>("idle");
  /** The last saved invoice: shown read-only while idle, restored when an edit is discarded. */
  const [saved, setSaved] = useState<Invoice | null>(null);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  /** "Tìm kiếm" (F12) shows the invoice search page in the same tab. */
  const [screen, setScreen] = useState<"entry" | "search">("entry");
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [goldTypes, setGoldTypes] = useState<CatalogGoldType[]>([]);
  const [rules, setRules] = useState<PostingRule[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const refs = useMemo(() => (rules.length || methods.length ? salesRefs(rules, methods) : NO_REFS), [rules, methods]);
  /** Bumped after a save so the customers' purchases today are counted again. */
  const [customerTick, setCustomerTick] = useState(0);
  const locked = status === "idle";

  useEffect(() => {
    void (async () => {
      try {
        const [w, g, r, m] = await Promise.all([fetchWarehouses(), goldTypesApi.list(), postingRulesApi.list(), paymentMethodsApi.list()]);
        setWarehouses(w);
        setGoldTypes(g);
        setRules(r);
        setMethods(m);
      } catch (e) {
        toast.error(t("sales.loadFailed"), { description: errorText(e, t) });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Customers of the invoice's branch, for the phone / ID card lookup.
  useEffect(() => {
    if (!inv.branchId) return;
    let stale = false;
    void (async () => {
      try {
        const today = localToday();
        const [list, todays] = await Promise.all([
          customersApi.list({ branchId: inv.branchId }),
          fetchInvoices({ branchId: inv.branchId, from: today, to: today }),
        ]);
        if (!stale) setCustomers(list.filter((c) => c.active).map((c) => salesCustomer(c, todays)));
      } catch {
        // No list: the lookup reports "not found" and the cashier can still sell to a walk-in customer.
      }
    })();
    return () => {
      stale = true;
    };
  }, [inv.branchId, customerTick]);

  /** Branch for a new invoice: the one picked in the header, else the main branch. */
  const workBranch = () => {
    const usable = branches.filter((b) => b.active);
    return usable.find((b) => b.id === headerBranch?.id)?.id ?? usable.find((b) => b.main)?.id ?? usable[0]?.id ?? "";
  };
  const stores = warehouses
    .filter((w) => w.branchId === inv.branchId && (w.active || w.id === inv.sellStore || w.id === inv.buyStore))
    .map((w) => ({ value: w.id, label: w.name }));

  const rootRef = useRef<HTMLDivElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const customerRef = useRef<HTMLInputElement>(null);
  // After unlocking, the inputs are enabled on the next render: focus then.
  const focusScan = () => requestAnimationFrame(() => scanRef.current?.focus());

  const load = (invoice: Invoice, next: SalesStatus) => {
    dispatch({ type: "load", invoice });
    setStatus(next);
    setAddCustomerOpen(false);
    setPrintOpen(false);
  };

  /**
   * Scan: look the tag up on the server. Not sold below zero: only a piece in stock can be added
   * (or, while editing, a piece this invoice itself sold). The server checks again when saving.
   */
  const scan = async (code: string) => {
    if (!inv.branchId) {
      toast.warning(t("sales.scan.noBranch"), { description: t("sales.scan.noBranch.desc") });
      return false;
    }
    try {
      const p = await lookupProduct(inv.branchId, code);
      const ownSale = status === "edit" && saved?.lines.some((l) => l.productId === p.id);
      if (p.status !== "IN_STOCK" && !ownSale) {
        toast.error(t(p.status === "SOLD" ? "sales.scan.sold" : p.status === "ISSUED" ? "sales.scan.issued" : "sales.scan.draft", { code: p.code }), {
          description: `${p.name} · ${t("sales.scan.noNegative")}`,
        });
        return false;
      }
      const goldCode = goldTypes.find((g) => g.id === p.goldTypeId)?.code.toLowerCase() ?? "";
      addTagged({
        productId: p.id,
        code: p.code,
        subCode: p.subCode ?? undefined,
        name: p.name,
        goldType: goldCode,
        weight: p.totalWeight,
        stoneWeight: p.stoneWeight,
        labor: p.laborFee,
        stoneFee: p.stoneFee,
      });
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        toast.error(t("sales.scan.notFound", { code }), { description: t("sales.scan.notFound.desc") });
      } else toast.error(errorText(e, t));
      return false;
    }
  };

  const addTagged = (item: CatalogItem) => {
    if (inv.lines.some((l) => l.code === item.code)) toast.warning(t("sales.scan.duplicate"), { description: `${item.code} · ${item.name}` });
    dispatch({ type: "addTagged", item });
    focusScan();
  };

  const addQuick = (item: QuickItem) => {
    dispatch({ type: "addQuick", item });
    // Known weight: back to the scanner. Otherwise the new line's weight cell takes focus.
    if (item.weight) focusScan();
  };

  const save = async () => {
    if (busy) return;
    if (inv.lines.length === 0) {
      toast.warning(t("sales.save.empty"));
      return;
    }
    const unweighed = inv.lines.find((l) => l.kind === "buy" && l.weight === 0);
    if (unweighed) {
      dispatch({ type: "select", id: unweighed.id });
      toast.warning(t("sales.save.zeroWeight"), { description: t("sales.save.zeroWeight.desc", { name: unweighed.name }) });
      return;
    }
    setBusy(true);
    try {
      const res = await saveInvoice(status === "edit" && saved?.id ? saved.id : null, toInput(inv, totals));
      const net = Number(res.netAmount);
      const direction = net > 0 ? "due" : net < 0 ? "refund" : "settled";
      toast.success(t(status === "edit" ? "sales.save.updated" : "sales.save.done", { no: res.invoiceNo }), {
        description: `Hóa đơn treo · Chờ xác nhận tại Thu chi · ${t(`sales.pay.${direction}`)}: ${fmtMoney(Math.abs(net))} đ`,
      });
      const done = { ...inv, settlementStatus: res.status, id: res.id, docNo: res.invoiceNo, date: res.invoiceDate, transactionTime: res.transactionTime, staff: res.staffName ?? "", employeeId: res.employeeId, createdBy: res.createdBy, selectedId: null };
      window.dispatchEvent(new Event("transactions-changed"));
      setSaved(done);
      load(done, "idle");
      setCustomerTick((n) => n + 1);
    } catch (e) {
      // E.g. a piece sold meanwhile at another counter: nothing is saved, the invoice stays open to fix.
      toast.error(t("sales.save.failed"), { description: errorText(e, t) });
    } finally {
      setBusy(false);
    }
  };

  const onAction = (a: BarAction) => {
    switch (a) {
      case "new": {
        if (!locked || busy) return;
        const branchId = workBranch();
        if (!branchId) return void toast.warning(t("sales.noBranch"));
        const store = warehouses.find((w) => w.branchId === branchId && w.active)?.id ?? "";
        setScreen("entry");
        load(newInvoice(user?.displayName ?? "", branchId, store, refs.defaults), "new");
        return focusScan();
      }
      case "save":
        return locked ? undefined : void save();
      case "edit":
        if (!locked || !saved || busy) return;
        if (saved.settlementStatus !== "PENDING") return void toast.warning("Chỉ sửa được hóa đơn treo");
        setStatus("edit");
        return focusScan();
      case "cancel":
        if (locked || busy) return;
        // A new invoice is dropped; an edit goes back to what was saved.
        load(status === "edit" && saved ? saved : blankInvoice(), "idle");
        if (status === "new") setSaved(null);
        toast.info(t("sales.discarded"));
        return;
      case "delete": {
        if (!locked || !saved?.id || busy) return;
        if (saved.settlementStatus !== "PENDING")
          return void toast.warning("Hóa đơn đã thu chi không được xóa", {
            description: "Xóa phiếu thu/chi của hóa đơn trong Sổ quỹ để hóa đơn trở về trạng thái treo.",
          });
        const { id, docNo } = saved;
        setBusy(true);
        // Only pending invoices are deleted; their pieces were never taken out of stock.
        deleteInvoice(id)
          .then(() => {
            window.dispatchEvent(new Event("transactions-changed"));
            setSaved(null);
            load(blankInvoice(), "idle");
            setCustomerTick((n) => n + 1);
            toast.info(t("sales.deleted"), { description: docNo });
          })
          .catch((e) => toast.error(t("sales.delete.failed"), { description: errorText(e, t) }))
          .finally(() => setBusy(false));
        return;
      }
      case "removeLine":
        if (!locked && inv.selectedId) dispatch({ type: "removeLine", id: inv.selectedId });
        return;
      case "search":
        if (!locked || busy) return;
        return setScreen((v) => (v === "search" ? "entry" : "search"));
      case "einvoice":
      case "draftExport":
        toast.info(t(`sales.action.${a}`), { description: t("start.comingSoon") });
        return;
    }
  };

  /** Opens an invoice from the search page: shown read-only, ready to print, edit or delete. */
  const openInvoice = (r: SalesInvoice, edit = false) => {
    if (edit && r.status !== "PENDING") return void toast.warning("Chỉ sửa được hóa đơn treo");
    const shown = invoiceOf(r, CUSTOMERS.find((c) => c.id === r.customerId) ?? null);
    setSaved(shown);
    load(shown, edit ? "edit" : "idle");
    setScreen("entry");
  };

  const onPrint = (kind: PrintKind) => toast.info(t("sales.print.sent", { name: t(`sales.print.${kind}`) }), { description: inv.docNo });

  // Function keys. Rebuilt every render so each handler sees the current invoice and status.
  const shortcuts = useRef<Record<string, () => void>>({});
  const noop = () => {};
  shortcuts.current = addCustomerOpen
    ? { F3: noop, F4: noop, F5: noop, F7: noop, F8: noop, F9: noop, F11: noop, F12: noop } // dialog on top: keys stay inside it
    : screen === "search"
    ? { F3: noop, F4: () => onAction("new"), F5: noop, F7: noop, F8: noop, F9: noop, F11: noop, F12: () => setScreen("entry") }
    : {
    F3: () => onAction("edit"),
    F4: () => onAction("new"),
    F5: () => onAction("save"),
    F7: () => locked && saved && setPrintOpen(true),
    F8: () => onAction("removeLine"),
    F9: () => !locked && setAddCustomerOpen(true),
    F11: () => onAction("cancel"),
    F12: () => onAction("search"),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.key in shortcuts.current) || e.ctrlKey || e.altKey || e.metaKey) return;
      // Only while this tab is the visible one (hidden tabs stay mounted).
      if (rootRef.current?.closest<HTMLElement>("[role=tabpanel]")?.hidden) return;
      e.preventDefault(); // F5 would reload the webview, F11 go full screen, F12 open devtools.
      // Blurring commits the cell being edited; run the shortcut once that update has rendered.
      (document.activeElement as HTMLElement | null)?.blur?.();
      setTimeout(() => shortcuts.current[e.key]?.());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div ref={rootRef} className="flex h-full min-h-[620px] min-w-[1080px] flex-col gap-2.5 p-2.5">
      <div className={screen === "entry" ? "contents" : "hidden"}>
      <DocBar
        type={invoiceType(inv.lines)}
        invoice={inv}
        onField={(field, value) => dispatch({ type: "setField", field, value })}
        locked={locked}
        me={user?.displayName ?? ""}
        stores={stores}
        saleMethods={withSaved(refs.saleMethods, inv.saleMethod, rules, methods)}
        buyMethods={withSaved(refs.buyMethods, inv.buyMethod, rules, methods)}
      />

      {/* A disabled fieldset disables every input and button inside it in one place. */}
      <fieldset disabled={locked} className="flex min-h-0 min-w-0 flex-1 gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <CustomerCard
            customer={inv.customer}
            onCustomer={(customer) => {
              dispatch({ type: "setCustomer", customer });
              if (customer) focusScan();
            }}
            note={inv.note}
            onNote={(value) => dispatch({ type: "setField", field: "note", value })}
            onNotFound={(query) =>
              toast.warning(t("sales.customer.notFound", { query }), { description: t("sales.customer.notFound.desc") })
            }
            addOpen={addCustomerOpen}
            onAddOpen={setAddCustomerOpen}
            onAdded={async (draft) => {
              try {
                const created = await customersApi.create({
                  branchId: inv.branchId,
                  groupId: null,
                  code: draft.code ?? "",
                  active: true,
                  fullName: draft.name,
                  phone: draft.phone || null,
                  email: draft.email ?? null,
                  gender: null,
                  birthDate: draft.birthDate ?? null,
                  address: draft.address ?? null,
                  idCardNumber: draft.idCard ?? null,
                  idCardIssuedDate: draft.idIssuedDate ?? null,
                  idCardIssuedPlace: null,
                  taxCode: draft.taxCode ?? null,
                  note: draft.note ?? null,
                });
                const customer = salesCustomer(created, []);
                addCustomer(customer);
                dispatch({ type: "setCustomer", customer });
                setAddCustomerOpen(false);
                toast.success(t("sales.customer.added"), { description: `${customer.name} · ${customer.phone}` });
                focusScan();
              } catch (e) {
                toast.error(t("sales.customer.addFailed"), { description: errorText(e, t) });
              }
            }}
            searchRef={customerRef}
          />

          <section aria-label={t("sales.lines.title")} className={`${card} flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <ScanBar inputRef={scanRef} onScan={scan} />
            <LinesTable
              lines={inv.lines}
              totals={totals}
              selectedId={inv.selectedId}
              locked={locked}
              onSelect={(id) => dispatch({ type: "select", id })}
              onUpdate={(id, patch) => dispatch({ type: "updateLine", id, patch })}
              onRemove={(id) => dispatch({ type: "removeLine", id })}
            />
          </section>
        </div>

        <aside className="flex min-h-0 w-[340px] shrink-0 flex-col gap-2.5 overflow-y-auto">
          <QuickItems onAdd={addQuick} />
          <PaymentPanel
            totals={totals}
            discount={inv.discount}
            discountUnit={inv.discountUnit}
            onDiscount={(value, unit) => dispatch({ type: "setDiscount", value, unit })}
            wastage={inv.wastage}
            onWastage={(value) => dispatch({ type: "setWastage", value })}
            onTransfer={(value) => dispatch({ type: "setTransfer", value })}
            bank={inv.bank}
            onBank={(value) => dispatch({ type: "setField", field: "bank", value })}
            banks={withSaved(refs.banks, inv.bank, rules, methods)}
          />
        </aside>
      </fieldset>

      <ActionBar
        status={status}
        hasSaved={saved !== null}
        onAction={onAction}
        onPrint={onPrint}
        printOpen={printOpen}
        onPrintOpen={setPrintOpen}
      />
      </div>

      <SalesSearch
        active={screen === "search"}
        branchId={headerBranch?.id ?? null}
        onOpen={openInvoice}
        onEdit={r => openInvoice(r, true)}
        onNew={() => onAction("new")}
        onBack={() => setScreen("entry")}
      />
    </div>
  );
}
