/** Tài khoản kế toán (finance.accounts); khớp AccountResponse. */
export interface LedgerAccount {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  /** Tài khoản sổ cái (hạch toán được). */
  ledger: boolean;
  /** Theo dõi công nợ. */
  debt: boolean;
  active: boolean;
  note: string | null;
}
export interface LedgerAccountInput {
  code: string;
  name: string;
  parentId: string | null;
  ledger: boolean;
  debt: boolean;
  active: boolean;
  note: string | null;
}

/** Định khoản tự động (finance.posting_rules): hình thức bán / mua trên hóa đơn, đối ứng phiếu thu chi. */
export interface PostingRule {
  id: string;
  code: string;
  name: string;
  accountId: string | null;
  accountCode: string | null;
  /** Hiện ở ô "HT bán" của hóa đơn. */
  useSell: boolean;
  /** Hiện ở ô "HT mua" của hóa đơn. */
  useBuy: boolean;
  active: boolean;
  note: string | null;
}
export interface PostingRuleInput {
  code: string;
  name: string;
  accountId: string | null;
  useSell: boolean;
  useBuy: boolean;
  active: boolean;
  note: string | null;
}

export type PaymentKind = "CASH" | "BANK";

/** Hình thức thanh toán (tiền mặt / tài khoản ngân hàng), gắn với một định khoản tự động. */
export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  kind: PaymentKind;
  bankName: string | null;
  /** Mã ngân hàng VietQR (BIN 6 số): có thì tạo được mã QR chuyển khoản. */
  bankBin: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  postingRuleId: string | null;
  postingRuleCode: string | null;
  sortOrder: number;
  active: boolean;
  note: string | null;
}
export interface PaymentMethodInput {
  code: string;
  name: string;
  kind: PaymentKind;
  bankName: string | null;
  bankBin: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  postingRuleId: string | null;
  sortOrder: number | null;
  active: boolean;
  note: string | null;
}

export type VoucherKind = "RECEIPT" | "PAYMENT";

/** Phiếu thu (PT…) / phiếu chi (PC…). */
export interface CashVoucher {
  invoiceId?: string | null;
  id: string;
  voucherNo: string;
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  kind: VoucherKind;
  voucherDate: string;
  paymentMethodId: string;
  paymentMethodName: string;
  postingRuleId: string | null;
  postingRuleCode: string | null;
  amount: number;
  partnerName: string | null;
  reason: string;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}
export interface CashVoucherInput {
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  kind: VoucherKind;
  voucherDate: string | null;
  paymentMethodId: string;
  postingRuleId: string | null;
  amount: number;
  partnerName: string | null;
  reason: string;
  note: string | null;
}

/** Số liệu trong ngày của chi nhánh (server tính). */
export interface ShiftSummary {
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  date: string;
  invoiceCount: number;
  salesCashIn: number;
  salesCashOut: number;
  salesTransferIn: number;
  salesTransferOut: number;
  voucherCount: number;
  voucherCashIn: number;
  voucherCashOut: number;
  voucherBankIn: number;
  voucherBankOut: number;
}

export interface ShiftClosing {
  id: string;
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  closingDate: string;
  openingCash: number;
  salesCashIn: number;
  salesCashOut: number;
  salesTransferIn: number;
  salesTransferOut: number;
  voucherCashIn: number;
  voucherCashOut: number;
  expectedCash: number;
  countedCash: number;
  difference: number;
  invoiceCount: number;
  voucherCount: number;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
}
export interface ShiftClosingInput {
  branchId: string;
  transactionTime?: string | null;
  employeeId?: string | null;
  employeeName?: string | null;
  closingDate: string;
  openingCash: number;
  countedCash: number;
  note: string | null;
}
