import { localTimeNow } from "../../../libs/transactionTime";
import type { CatalogItem, QuickItem, SalesRefs } from "./reference";
import { getGoldType } from "./prices";
import type { SalesInvoice } from "../actions/sales";
import type { Customer, DiscountUnit, Invoice, InvoiceLine, InvoiceType } from "./types";

/** Fields the cashier can type. The document number is not one: the system issues it. */
export type InvoiceField = "date" | "transactionTime" | "staff" | "employeeId" | "saleMethod" | "buyMethod" | "sellStore" | "buyStore" | "note" | "bank";

export type InvoiceAction =
  /** Replace the whole invoice: a new one, the blank screen, or a saved one being restored. */
  | { type: "load"; invoice: Invoice }
  | { type: "setCustomer"; customer: Customer | null }
  | { type: "setField"; field: InvoiceField; value: string }
  | { type: "addTagged"; item: CatalogItem }
  | { type: "addQuick"; item: QuickItem }
  | { type: "updateLine"; id: string; patch: Partial<InvoiceLine> }
  | { type: "removeLine"; id: string }
  | { type: "select"; id: string | null }
  | { type: "setDiscount"; value: number; unit?: DiscountUnit }
  | { type: "setWastage"; value: number }
  | { type: "setTransfer"; value: number }
  /** The price board changed: lines still on the old board price follow it. */
  | { type: "setLines"; lines: InvoiceLine[] };

let lineSeq = 0;
const newId = () => `l${++lineSeq}`;

function emptyInvoice(branchId: string, staff: string, store: string, defaults: SalesRefs["defaults"]): Invoice {
  return {
    branchId,
    docNo: "",
    date: localToday(),
    transactionTime: localTimeNow(),
    staff,
    saleMethod: defaults.saleMethod,
    buyMethod: defaults.buyMethod,
    customer: null,
    sellStore: store,
    buyStore: store,
    note: "",
    lines: [],
    selectedId: null,
    discount: 0,
    discountUnit: "amount",
    wastage: 0,
    transfer: 0,
    bank: defaults.bank,
  };
}

/** What the locked screen shows before "Thêm mới". */
export const blankInvoice = () => ({ ...emptyInvoice("", "", "", { saleMethod: "", buyMethod: "", bank: "" }), date: "", transactionTime: "" });

/**
 * "Thêm mới": today, the signed-in cashier, the branch's first store, the default methods (BTS / MTS)
 * and bank. The number is issued by the server on save.
 */
export const newInvoice = (staff: string, branchId: string, store: string, defaults: SalesRefs["defaults"]) =>
  emptyInvoice(branchId, staff, store, defaults);

export const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** A saved invoice (with its lines) as the sales screen shows it. `customer`: the customer on file, if known. */
export function invoiceOf(r: SalesInvoice, customer: Customer | null): Invoice {
  const known = customer ?? (r.customerId || r.customerName ? { id: r.customerId ?? "", name: r.customerName ?? "", phone: r.customerPhone ?? "", purchasesToday: 0 } : null);
  return {
    id: r.id,
    branchId: r.branchId,
    docNo: r.invoiceNo,
    date: r.invoiceDate,
    transactionTime: r.transactionTime,
    settlementStatus: r.status,
    staff: r.staffName ?? "",
    employeeId: r.employeeId,
    createdBy: r.createdBy,
    saleMethod: r.saleRuleId ?? "",
    buyMethod: r.buyRuleId ?? "",
    customer: known,
    sellStore: r.sellWarehouseId ?? "",
    buyStore: r.buyWarehouseId ?? "",
    note: r.note ?? "",
    lines: (r.lines ?? []).map((l) => ({
      id: newId(),
      kind: l.kind === "SELL" ? "sell" : "buy",
      productId: l.productId ?? undefined,
      code: l.code,
      subCode: l.subCode ?? undefined,
      name: l.name,
      note: l.note ?? undefined,
      goldType: (l.goldTypeCode ?? "").toLowerCase(),
      qty: l.qty,
      weight: Number(l.totalWeight),
      stoneWeight: Number(l.stoneWeight),
      price: Number(l.price),
      labor: Number(l.laborFee),
      stoneFee: Number(l.stoneFee),
    })),
    selectedId: null,
    discount: Number(r.discountAmount),
    discountUnit: "amount",
    wastage: Number(r.wastageAmount),
    transfer: Number(r.transferAmount),
    bank: r.transferMethodId ?? "",
  };
}

export function invoiceType(lines: InvoiceLine[]): InvoiceType {
  const sell = lines.some((l) => l.kind === "sell");
  const buy = lines.some((l) => l.kind === "buy");
  return sell && buy ? "exchange" : sell ? "sell" : buy ? "buy" : "empty";
}

/** Adds a line and selects it. */
const add = (s: Invoice, line: InvoiceLine): Invoice => ({ ...s, lines: [...s.lines, line], selectedId: line.id });

export function invoiceReducer(s: Invoice, a: InvoiceAction): Invoice {
  switch (a.type) {
    case "load":
      return a.invoice;
    case "setCustomer":
      return { ...s, customer: a.customer };
    case "setField":
      return { ...s, [a.field]: a.value };
    case "addTagged": {
      // A tag is unique: scanning it twice does not sell the piece twice.
      const existing = s.lines.find((l) => l.code === a.item.code);
      if (existing) return { ...s, selectedId: existing.id };
      // A scanned tag is always sold, at today's sell price plus the labor and stone fee on the tag.
      const g = getGoldType(a.item.goldType);
      return add(s, {
        kind: "sell",
        id: newId(),
        productId: a.item.productId,
        code: a.item.code,
        subCode: a.item.subCode,
        name: a.item.name,
        goldType: a.item.goldType,
        qty: 1,
        weight: a.item.weight,
        stoneWeight: a.item.stoneWeight,
        price: g.sell,
        labor: a.item.labor,
        stoneFee: a.item.stoneFee,
      });
    }
    case "addQuick": {
      const g = getGoldType(a.item.goldType);
      return add(s, {
        id: newId(),
        kind: "buy",
        code: a.item.id.toUpperCase(),
        name: a.item.name,
        goldType: g.id,
        qty: 1,
        weight: a.item.weight ?? 0,
        stoneWeight: 0,
        price: g.buy,
        labor: 0,
        stoneFee: 0,
      });
    }
    case "updateLine":
      return { ...s, lines: s.lines.map((l) => (l.id === a.id ? { ...l, ...a.patch } : l)) };
    case "setLines":
      return { ...s, lines: a.lines };
    case "removeLine": {
      const i = s.lines.findIndex((l) => l.id === a.id);
      const lines = s.lines.filter((l) => l.id !== a.id);
      const selectedId = s.selectedId === a.id ? (lines[i] ?? lines[i - 1])?.id ?? null : s.selectedId;
      return { ...s, lines, selectedId };
    }
    case "select":
      return { ...s, selectedId: a.id };
    case "setDiscount":
      return { ...s, discount: a.value, discountUnit: a.unit ?? s.discountUnit };
    case "setWastage":
      return { ...s, wastage: a.value };
    case "setTransfer":
      return { ...s, transfer: a.value };
  }
}
