import { authRequest } from "../../../libs/api";
import type { Product } from "../../products/lib/types";

/** Ba loại chứng từ kho dùng chung một màn: xuất kho, chuyển kho, kiểm kho. */
export type StockDocKind = "issue" | "transfer" | "stocktake";

export type IssueReason = "RETURN_SUPPLIER" | "MELT" | "DAMAGED" | "OTHER";
export const ISSUE_REASONS: IssueReason[] = ["RETURN_SUPPLIER", "MELT", "DAMAGED", "OTHER"];

/** Kiểm kho: khớp (có trên sổ, có quét), thiếu (có trên sổ, không quét), thừa (quét được, không có trên sổ kho đó). */
export type StocktakeResult = "FOUND" | "MISSING" | "EXTRA";

export interface StockDocLine {
  lineNo: number;
  /** Kho trước khi xuất / chuyển, hoặc kho trên sổ lúc kiểm. */
  warehouseId: string | null;
  result: StocktakeResult | null;
  capitalCost: number | null;
  product: Product;
}

/** Khớp StockDocResponse. `lines` chỉ có khi lấy một phiếu. */
export interface StockDoc {
  id: string;
  docNo: string;
  branchId: string;
  transactionTime?: string | null;
  date: string;
  /** Xuất kho: lý do. */
  reason: IssueReason | null;
  /** Xuất kho: nhà cung cấp (bắt buộc khi trả NCC). */
  supplierId: string | null;
  /** Chuyển kho: kho nhận. Kiểm kho: kho kiểm (null = mọi kho). */
  warehouseId: string | null;
  groupId?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  note: string | null;
  lineCount: number;
  expectedCount: number | null;
  foundCount: number | null;
  missingCount: number | null;
  extraCount: number | null;
  createdAt: string;
  createdBy: string | null;
  lines: StockDocLine[] | null;
}

export interface StockDocInput {
  branchId: string;
  transactionTime?: string | null;
  date: string | null;
  reason: IssueReason | null;
  supplierId: string | null;
  warehouseId: string | null;
  groupId?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  note: string | null;
  productIds: string[];
}

export interface StockDocQuery {
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
  keyword?: string | null;
}

const PATH: Record<StockDocKind, string> = { issue: "/stock-issues", transfer: "/stock-transfers", stocktake: "/stocktakes" };

/** Tìm phiếu (không kèm dòng), mới nhất trước; tối đa 1000. */
export function fetchStockDocs(kind: StockDocKind, query: StockDocQuery = {}): Promise<StockDoc[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<StockDoc[]>(q.length ? `${PATH[kind]}?${new URLSearchParams(q)}` : PATH[kind]);
}

export function fetchStockDoc(kind: StockDocKind, id: string): Promise<StockDoc> {
  return authRequest<StockDoc>(`${PATH[kind]}/${id}`);
}

/**
 * Lưu phiếu. Xuất: các món sang "đã xuất kho". Chuyển: các món sang kho nhận.
 * Kiểm: chỉ ghi nhận khớp / thiếu / thừa, không đổi tồn kho.
 */
export function createStockDoc(kind: StockDocKind, input: StockDocInput): Promise<StockDoc> {
  return authRequest<StockDoc>(PATH[kind], { method: "POST", body: input });
}

/** Xóa phiếu: xuất → các món về lại kho cũ; chuyển → về kho cũ (chỉ khi món còn ở kho nhận). */
export function deleteStockDoc(kind: StockDocKind, id: string): Promise<void> {
  return authRequest<void>(`${PATH[kind]}/${id}`, { method: "DELETE" });
}
