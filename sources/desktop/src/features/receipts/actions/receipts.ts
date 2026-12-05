import { authRequest } from "../../../libs/api";
import type { Receipt, ReceiptInput } from "../lib/types";

/** Bộ lọc tìm phiếu; bỏ trống = không lọc. Ngày dạng yyyy-MM-dd. */
export interface ReceiptQuery {
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
  warehouseId?: string | null;
  supplierId?: string | null;
  /** Phiếu có món thuộc nhóm này (cả nhóm con). */
  groupId?: string | null;
  /** Phiếu có món khớp mã / mã vạch / tên. */
  product?: string | null;
  /** Số phiếu / ghi chú. */
  keyword?: string | null;
}

/** Tìm phiếu nhập (không kèm dòng), mới nhất trước; tối đa 1000 phiếu. */
export function fetchReceipts(query: ReceiptQuery = {}): Promise<Receipt[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<Receipt[]>(q.length ? `/receipts?${new URLSearchParams(q)}` : "/receipts");
}

/** Một dòng phiếu nhập kèm đầu phiếu và thông tin món, dùng cho báo cáo nhập kho. */
export interface ReceiptReportLine {
  receiptId: string;
  receiptNo: string;
  receiptDate: string;
  supplierId: string | null;
  supplierName: string | null;
  warehouseId: string;
  warehouseName: string;
  note: string | null;
  totalCost: number;
  cashPaidCost: number;
  transferPaidCost: number;
  lineNo: number;
  productId: string;
  productGroupId: string;
  productGroupName: string;
  code: string;
  subCode: string | null;
  name: string;
  goldTypeCode: string;
  goldTypeName: string;
  totalWeight: number;
  stoneWeight: number;
  goldWeight: number;
  purchasePrice: number;
  costLaborFee: number;
  costStoneFee: number;
  sellPrice: number;
  laborFee: number;
  stoneFee: number;
  capitalCost: number;
}

export interface ReceiptReportLineQuery {
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
}

/** Toàn bộ dòng phiếu nhập trong kỳ cho báo cáo nhập kho. */
export function fetchReceiptReportLines(query: ReceiptReportLineQuery = {}): Promise<ReceiptReportLine[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<ReceiptReportLine[]>(q.length ? `/receipts/report-lines?${new URLSearchParams(q)}` : "/receipts/report-lines");
}

/** Một phiếu kèm các món hàng của phiếu. */
export function fetchReceipt(id: string): Promise<Receipt> {
  return authRequest<Receipt>(`/receipts/${id}`);
}

/** Lập phiếu nhập: tạo các món và nhập vào kho trong một lần (lỗi một dòng thì không lưu gì). */
export function createReceipt(input: ReceiptInput): Promise<Receipt> {
  return authRequest<Receipt>("/receipts", { method: "POST", body: input });
}
