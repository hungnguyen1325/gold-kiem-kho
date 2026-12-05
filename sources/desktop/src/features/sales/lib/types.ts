/** Invoice type, derived from its lines: only sold → sell, only bought → buy, both → exchange. */
export type InvoiceType = "empty" | "sell" | "buy" | "exchange";

/** Direction of one line: the shop sells it or buys it in. */
export type LineKind = "sell" | "buy";

/** Gold type ("tuổi vàng") with today's prices, in VND per chỉ. */
export interface GoldType {
  id: string;
  /** Short label shown in the grid: "9999", "18K"… */
  label: string;
  /** Purity in ‰ (999.9, 750…). */
  purity: number;
  buy: number;
  sell: number;
}

export interface InvoiceLine {
  id: string;
  kind: LineKind;
  /** Sold lines: the tagged product (uuid) the line sells. */
  productId?: string;
  code: string;
  subCode?: string;
  name: string;
  note?: string;
  goldType: string;
  qty: number;
  /** Weights are line totals, in chỉ. */
  weight: number;
  stoneWeight: number;
  /** VND per chỉ of pure weight (weight − stoneWeight). */
  price: number;
  labor: number;
  stoneFee: number;
}

export interface Customer {
  id: string;
  /** "Mã khách": defaults to the phone number. */
  code?: string;
  name: string;
  phone: string;
  /** Số căn cước (12 digits). */
  idCard?: string;
  /** ISO dates (yyyy-mm-dd). */
  birthDate?: string;
  idIssuedDate?: string;
  address?: string;
  email?: string;
  taxCode?: string;
  /** Photos of the ID card (data URLs until there is a backend to upload to). */
  idFront?: string;
  idBack?: string;
  note?: string;
  purchasesToday: number;
  lastPurchase?: string;
}

export type DiscountUnit = "amount" | "percent";

export interface Invoice {
  settlementStatus?: "PENDING" | "SETTLED" | "DELETED";
  /** Server uuid once saved. */
  id?: string;
  /** Branch the invoice belongs to (uuid): products, customers and stores come from it. */
  branchId: string;
  /** Issued by the server when the invoice is first saved. */
  docNo: string;
  date: string;
  transactionTime?: string | null;
  staff: string;
  employeeId?: string | null;
  createdBy?: string | null;
  /** "Hình thức bán" / "Hình thức mua": posting-rule uuids (định khoản tự động, default BTS / MTS). */
  saleMethod: string;
  buyMethod: string;
  customer: Customer | null;
  /** "Kho bán" / "Kho mua" (warehouse uuids): where sold goods leave from and bought gold goes to. */
  sellStore: string;
  buyStore: string;
  note: string;
  lines: InvoiceLine[];
  selectedId: string | null;
  discount: number;
  discountUnit: DiscountUnit;
  /** "Trừ hao": VND kept back from what the shop pays for bought-in gold. */
  wastage: number;
  transfer: number;
  /** Payment method (bank account) receiving the transfer: uuid. */
  bank: string;
}
