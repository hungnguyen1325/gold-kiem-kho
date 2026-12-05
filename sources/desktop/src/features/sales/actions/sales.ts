import { authRequest } from "../../../libs/api";
import type { Product } from "../../products/lib/types";

export type InvoiceLineKind = "SELL" | "BUY";

/** Gửi khi lưu hóa đơn (SalesInvoiceRequest). Tiền hàng, phải thu, tiền mặt do server tính lại. */
export interface SalesInvoiceInput {
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  invoiceDate: string | null;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  staffName: string | null;
  /** Hình thức bán / mua = định khoản tự động; null = mặc định BTS / MTS. */
  saleRuleId: string | null;
  buyRuleId: string | null;
  sellWarehouseId: string | null;
  buyWarehouseId: string | null;
  note: string | null;
  /** Tài khoản nhận chuyển khoản; bắt buộc khi có tiền chuyển khoản. */
  transferMethodId: string | null;
  discountAmount: number;
  wastageAmount: number;
  transferAmount: number;
  lines: SalesInvoiceLineInput[];
}

export interface SalesInvoiceLineInput {
  kind: InvoiceLineKind;
  /** Bắt buộc với dòng bán: món có tem đang trong kho. */
  productId: string | null;
  code: string;
  subCode: string | null;
  name: string;
  goldTypeCode: string | null;
  qty: number;
  totalWeight: number;
  stoneWeight: number;
  price: number;
  laborFee: number;
  stoneFee: number;
  note: string | null;
}

export interface SalesInvoiceLine extends Omit<SalesInvoiceLineInput, "productId"> {
  lineNo: number;
  productId: string | null;
  goldWeight: number;
  amount: number;
}

/** Khớp SalesInvoiceResponse; `lines` chỉ có khi lấy một hóa đơn. */
export interface SalesInvoice {
  status: "PENDING" | "SETTLED" | "DELETED";
  settledAt?: string | null;
  id: string;
  invoiceNo: string;
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  invoiceDate: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  staffName: string | null;
  saleRuleId: string | null;
  saleRuleCode: string | null;
  buyRuleId: string | null;
  buyRuleCode: string | null;
  sellWarehouseId: string | null;
  buyWarehouseId: string | null;
  note: string | null;
  sellCount: number;
  buyCount: number;
  sellAmount: number;
  buyAmount: number;
  discountAmount: number;
  wastageAmount: number;
  /** > 0: khách trả; < 0: cửa hàng trả khách. */
  netAmount: number;
  transferAmount: number;
  cashAmount: number;
  transferMethodId: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  lines: SalesInvoiceLine[] | null;
}

export interface SalesInvoiceQuery {
  status?: "ALL" | "PENDING" | "SETTLED" | "DELETED";
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
  customerId?: string | null;
  /** Hóa đơn có dòng khớp mã / tên hàng. */
  product?: string | null;
  /** Số hóa đơn / tên, điện thoại khách / ghi chú. */
  keyword?: string | null;
}

/** Tra một món theo đúng mã hàng / mã vạch trong chi nhánh (mọi trạng thái). Không có: lỗi 404. */
export function lookupProduct(branchId: string, code: string): Promise<Product> {
  return authRequest<Product>(`/products/lookup?${new URLSearchParams({ branchId, code })}`);
}

/** Tìm hóa đơn (không kèm dòng), mới nhất trước; tối đa 1000. */
export function fetchInvoices(query: SalesInvoiceQuery = {}): Promise<SalesInvoice[]> {
  const q = Object.entries({ status: "SETTLED", ...query }).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<SalesInvoice[]>(q.length ? `/sales-invoices?${new URLSearchParams(q)}` : "/sales-invoices");
}

export function fetchInvoice(id: string): Promise<SalesInvoice> {
  return authRequest<SalesInvoice>(`/sales-invoices/${id}`);
}

/**
 * Một dòng của báo cáo bán hàng: đầu hóa đơn + dòng hàng + tiền vốn của món.
 * Trả về cả dòng bán (kind SELL) và dòng mua vào (kind BUY); báo cáo lãi chỉ dùng dòng SELL.
 */
export interface SalesReportLine {
  transactionTime?: string | null;
  invoiceId: string;
  invoiceNo: string;
  invoiceDate: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  staffName: string | null;
  discountAmount: number;
  lineNo: number;
  kind: InvoiceLineKind;
  productId: string | null;
  productGroupId: string | null;
  productGroupName: string | null;
  code: string;
  subCode: string | null;
  name: string;
  goldTypeCode: string | null;
  qty: number;
  totalWeight: number;
  stoneWeight: number;
  goldWeight: number;
  price: number;
  laborFee: number;
  stoneFee: number;
  amount: number;
  /** Tiền vốn của món (null với dòng mua vào hoặc món đã bị xóa). */
  capitalCost: number | null;
  note: string | null;
}

export interface SalesReportLineQuery {
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
}

/** Toàn bộ dòng hóa đơn trong kỳ cho báo cáo bán hàng; mới nhất trước. */
export function fetchSalesReportLines(query: SalesReportLineQuery = {}): Promise<SalesReportLine[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<SalesReportLine[]>(q.length ? `/sales-invoices/report-lines?${new URLSearchParams(q)}` : "/sales-invoices/report-lines");
}

/** Lưu hóa đơn: thêm mới (id null) hoặc sửa. Món đã bán / không còn trong kho: lỗi 409, không lưu gì. */
export function saveInvoice(id: string | null, input: SalesInvoiceInput): Promise<SalesInvoice> {
  return id
    ? authRequest<SalesInvoice>(`/sales-invoices/${id}`, { method: "PUT", body: input })
    : authRequest<SalesInvoice>("/sales-invoices", { method: "POST", body: input });
}

/** Xóa hóa đơn; các món đã bán trên hóa đơn trở lại trong kho. */
export function deleteInvoice(id: string): Promise<void> {
  return authRequest<void>(`/sales-invoices/${id}`, { method: "DELETE" });
}
