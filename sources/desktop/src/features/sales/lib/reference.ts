// Reference lists and in-memory stores for the sales screen.
// Products, prices, customers, sale / buy methods (posting rules) and banks (payment methods) come from the backend.
import type { Customer, GoldType } from "./types";

/** Gold types ("tuổi vàng"). Prices are 0 until the price board has live figures. */
export const GOLD_TYPES: GoldType[] = [
  { id: "9999", label: "9999", purity: 999.9, buy: 0, sell: 0 },
  { id: "980", label: "98", purity: 980, buy: 0, sell: 0 },
  { id: "18k", label: "18K", purity: 750, buy: 0, sell: 0 },
  { id: "14k", label: "14K", purity: 583, buy: 0, sell: 0 },
  { id: "10k", label: "10K", purity: 416, buy: 0, sell: 0 },
  { id: "ag", label: "Bạc", purity: 925, buy: 0, sell: 0 },
];

/** A tagged product in stock, looked up by the code / barcode on its tag. */
export interface CatalogItem {
  productId: string;
  code: string;
  subCode?: string;
  name: string;
  goldType: string;
  weight: number;
  stoneWeight: number;
  labor: number;
  stoneFee: number;
}

/** One-click buttons on the right ("Mua vào"): untagged gold bought in, weighed at the counter. */
export interface QuickItem {
  id: string;
  name: string;
  goldType: string;
  /** Known weight (pressed rings); otherwise the cashier weighs and types it. */
  weight?: number;
}

export const QUICK_BUY: QuickItem[] = [
  { id: "nev", name: "Nhẫn ép vỉ", goldType: "9999" },
  { id: "nev-05", name: "Nhẫn ép vỉ 0.5 chỉ", goldType: "9999", weight: 0.5 },
  { id: "nev-1", name: "Nhẫn ép vỉ 1 chỉ", goldType: "9999", weight: 1 },
  { id: "nev-2", name: "Nhẫn ép vỉ 2 chỉ", goldType: "9999", weight: 2 },
  { id: "nev-3", name: "Nhẫn ép vỉ 3 chỉ", goldType: "9999", weight: 3 },
  { id: "nev-5", name: "Nhẫn ép vỉ 5 chỉ", goldType: "9999", weight: 5 },
  { id: "nev-10", name: "Nhẫn ép vỉ 10 chỉ", goldType: "9999", weight: 10 },
  { id: "vt", name: "Mua vàng ta", goldType: "980" },
  { id: "doi-vt", name: "Đổi vàng ta", goldType: "980" },
  { id: "vty", name: "Mua vàng tây", goldType: "18k" },
  { id: "bac", name: "Mua bạc", goldType: "ag" },
  { id: "dat", name: "Hàng đặt", goldType: "18k" },
  { id: "kotem", name: "Hàng không tem", goldType: "18k" },
];

/** A select option (uuid + what the cashier sees). */
export interface RefOption {
  value: string;
  label: string;
}

/** "Hình thức bán" / "Hình thức mua" (posting rules) and the banks a transfer can go to (payment methods). */
export interface SalesRefs {
  saleMethods: RefOption[];
  buyMethods: RefOption[];
  banks: RefOption[];
  /** Picked on a new invoice: BTS (bán trả sau), MTS (mua trả sau), the first bank. */
  defaults: { saleMethod: string; buyMethod: string; bank: string };
}

export const NO_REFS: SalesRefs = { saleMethods: [], buyMethods: [], banks: [], defaults: { saleMethod: "", buyMethod: "", bank: "" } };

/** Customers of the invoice's branch, loaded from the server (see Sales). */
export const CUSTOMERS: Customer[] = [];

/** Replaces the list (the branch's customers were (re)loaded). */
export const setCustomers = (list: Customer[]) => void CUSTOMERS.splice(0, CUSTOMERS.length, ...list);

/** New customers join the list, so the next lookup by phone / ID finds them. */
export const addCustomer = (c: Customer) => void CUSTOMERS.push(c);

/** Exact lookup by phone number or ID card number (spaces and dots ignored). */
export function findCustomer(query: string): Customer | undefined {
  const digits = query.replace(/\D/g, "");
  if (digits.length < 9) return undefined;
  return CUSTOMERS.find((c) => c.phone.replace(/\D/g, "") === digits || c.idCard === digits);
}
