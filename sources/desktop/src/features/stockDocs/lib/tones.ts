import type { StocktakeResult } from "../actions/stockDocs";

/** Màu nhãn kết quả kiểm kho: khớp xanh, thiếu đỏ, thừa vàng. */
export const RESULT_TONE: Record<StocktakeResult, string> = {
  FOUND: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  MISSING: "bg-red-50 text-red-700 ring-red-200",
  EXTRA: "bg-amber-50 text-amber-800 ring-amber-200",
};
