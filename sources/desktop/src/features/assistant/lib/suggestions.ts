import type { TranslationKeys } from "../../../libs/i18n";

const SALES: TranslationKeys[] = ["assistant.suggest.monthRevenue", "assistant.suggest.topProducts", "assistant.suggest.staff"];
const STOCK: TranslationKeys[] = ["assistant.suggest.stock", "assistant.suggest.slowStock"];
const MONEY: TranslationKeys[] = ["assistant.suggest.pending", "assistant.suggest.revenue"];

/** Câu hỏi gợi ý theo màn; chỉ những câu công cụ tra cứu hiện có trả lời được. */
const BY_MODULE: Record<string, TranslationKeys[]> = {
  sales: SALES,
  reports: SALES,
  overview: SALES,
  stock: STOCK,
  receipts: STOCK,
  issues: STOCK,
  transfer: STOCK,
  stocktake: STOCK,
  products: STOCK,
  cashbook: MONEY,
  ledger: MONEY,
  shiftReport: MONEY,
  priceList: ["assistant.suggest.price", "assistant.suggest.priceTrend"],
  customers: ["assistant.suggest.topCustomers", "assistant.suggest.monthRevenue"],
};

const DEFAULT: TranslationKeys[] = ["assistant.suggest.revenue", "assistant.suggest.stock", "assistant.suggest.pending", "assistant.suggest.price"];

export const suggestionsFor = (module: string): TranslationKeys[] => BY_MODULE[module] ?? DEFAULT;
