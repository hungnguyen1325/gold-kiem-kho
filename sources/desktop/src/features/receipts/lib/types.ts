import type { Product } from "../../products/lib/types";

/** Một dòng của phiếu nhập = một món hàng mới; khớp ReceiptLineRequest. Trọng lượng: chỉ; tiền: đồng. */
export interface ReceiptLineInput {
  groupId: string;
  goldTypeId: string;
  unitId: string;
  /** Bỏ trống = server tự tạo (10 ký tự). */
  code: string;
  subCode: string | null;
  /** Bỏ trống = server tự tạo (5 ký tự). */
  barcode: string;
  name: string;
  vatName: string | null;
  totalWeight: number;
  stoneWeight: number;
  laborFee: number;
  stoneFee: number;
  /** null = chưa đặt giá (tính theo bảng giá). */
  sellPrice: number | null;
  purchasePrice: number;
  costLaborFee: number;
  costStoneFee: number;
  note: string | null;
}

/** ReceiptRequest: lập phiếu thì các món được tạo và nhập thẳng vào kho. */
export interface ReceiptInput {
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  warehouseId: string;
  supplierId: string | null;
  /** yyyy-MM-dd; null = hôm nay. */
  receiptDate: string | null;
  note: string | null;
  cashPaidCost: number;
  transferPaidCost: number;
  lines: ReceiptLineInput[];
}

/** Phiếu nhập; khớp ReceiptResponse. `lines` chỉ có khi lấy một phiếu. */
export interface Receipt {
  id: string;
  receiptNo: string;
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  warehouseId: string;
  supplierId: string | null;
  receiptDate: string;
  note: string | null;
  lineCount: number;
  totalWeight: number;
  goldWeight: number;
  totalCost: number;
  cashPaidCost: number;
  transferPaidCost: number;
  /** Còn nợ nhà cung cấp = tổng − đã trả. */
  debt: number;
  createdAt: string;
  createdBy: string | null;
  lines: Product[] | null;
}

/** Dòng đang soạn trên màn hình (key chỉ dùng ở client). */
export interface LineDraft extends ReceiptLineInput {
  key: string;
}
