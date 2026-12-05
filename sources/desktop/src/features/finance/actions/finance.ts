import { authRequest, crud } from "../../../libs/api";
import type {
  CashVoucher,
  CashVoucherInput,
  LedgerAccount,
  LedgerAccountInput,
  PaymentMethod,
  PaymentMethodInput,
  PostingRule,
  PostingRuleInput,
  ShiftClosing,
  ShiftClosingInput,
  ShiftSummary,
} from "../lib/types";

export const ledgerAccountsApi = crud<LedgerAccount, LedgerAccountInput>("/ledger-accounts");
export const postingRulesApi = crud<PostingRule, PostingRuleInput>("/posting-rules");
export const paymentMethodsApi = crud<PaymentMethod, PaymentMethodInput>("/payment-methods");
/** list({ branchId, from, to, kind, keyword }) */
export const cashVouchersApi = crud<CashVoucher, CashVoucherInput>("/cash-vouchers");

export function fetchShiftSummary(branchId: string, date: string): Promise<ShiftSummary> {
  return authRequest<ShiftSummary>(`/shift-closings/summary?${new URLSearchParams({ branchId, date })}`);
}

export function fetchShiftClosings(query: { branchId?: string; from?: string; to?: string }): Promise<ShiftClosing[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1]);
  return authRequest<ShiftClosing[]>(q.length ? `/shift-closings?${new URLSearchParams(q)}` : "/shift-closings");
}

export function closeShift(input: ShiftClosingInput): Promise<ShiftClosing> {
  return authRequest<ShiftClosing>("/shift-closings", { method: "POST", body: input });
}

export function deleteShiftClosing(id: string): Promise<void> {
  return authRequest<void>(`/shift-closings/${id}`, { method: "DELETE" });
}
