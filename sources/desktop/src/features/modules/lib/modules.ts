import type { ComponentType } from "react";
import {
  IconAuditLog,
  IconBranches,
  IconBuyback,
  IconCashbook,
  IconCustomers,
  IconEmployees,
  IconIssues,
  IconLedger,
  IconOrders,
  IconOverview,
  IconPaymentMethods,
  IconPriceList,
  IconProducts,
  IconReceipts,
  IconRelabel,
  IconReports,
  IconReturns,
  IconSales,
  IconSettings,
  IconShiftReport,
  IconStock,
  IconStocktake,
  IconSuppliers,
  IconTransfer,
  IconWarehouses,
  IconWholesale,
  type BrandIconProps,
} from "../../../components/icons/BrandIcons";
import type { TranslationKeys } from "../../../libs/i18n";

export type ModuleGroup = "sales" | "warehouse" | "finance" | "system" | "admin";

export type ModuleId =
  | "sales"
  | "wholesale"
  | "orders"
  | "buyback"
  | "returns"
  | "customers"
  | "relabel"
  | "receipts"
  | "issues"
  | "transfer"
  | "stocktake"
  | "stock"
  | "products"
  | "cashbook"
  | "shiftReport"
  | "reports"
  | "ledger"
  | "priceList"
  | "employees"
  | "warehouses"
  | "suppliers"
  | "auditLog"
  | "overview"
  | "settings"
  | "branches"
  | "paymentMethods";

export interface ModuleInfo {
  id: ModuleId;
  group: ModuleGroup;
  label: TranslationKeys;
  desc: TranslationKeys;
  /** Brand icon (see components/icons/BrandIcons.tsx). */
  icon: ComponentType<BrandIconProps>;
}

export const MODULE_GROUPS: { id: ModuleGroup; label: TranslationKeys }[] = [
  { id: "sales", label: "group.sales" },
  { id: "warehouse", label: "group.warehouse" },
  { id: "finance", label: "group.finance" },
  { id: "system", label: "group.system" },
  { id: "admin", label: "group.admin" },
];

const m = (id: ModuleId, group: ModuleGroup, icon: ModuleInfo["icon"]): ModuleInfo => ({
  id,
  group,
  icon,
  // `as const` keeps the literal type, so a key missing from en.json fails `tsc`.
  label: `module.${id}` as const,
  desc: `module.${id}.desc` as const,
});

/** Every module in the app, in display order (grouped). */
export const MODULES: ModuleInfo[] = [
  m("sales", "sales", IconSales),
  m("wholesale", "sales", IconWholesale),
  m("orders", "sales", IconOrders),
  m("buyback", "sales", IconBuyback),
  m("returns", "sales", IconReturns),
  m("customers", "sales", IconCustomers),

  m("receipts", "warehouse", IconReceipts),
  m("issues", "warehouse", IconIssues),
  m("stock", "warehouse", IconStock),
  m("stocktake", "warehouse", IconStocktake),
  m("transfer", "warehouse", IconTransfer),
  m("products", "warehouse", IconProducts),
  m("relabel", "warehouse", IconRelabel),

  m("cashbook", "finance", IconCashbook),
  m("ledger", "finance", IconLedger),
  m("reports", "finance", IconReports),
  m("shiftReport", "finance", IconShiftReport),

  // Declarations ("khai báo") and system tools.
  m("priceList", "system", IconPriceList),
  m("employees", "system", IconEmployees),
  m("warehouses", "system", IconWarehouses),
  m("suppliers", "system", IconSuppliers),
  m("auditLog", "system", IconAuditLog),
  m("overview", "system", IconOverview),
  // Not on the Functions page: opened from the header's gear button (and the apps popover).
  m("settings", "system", IconSettings),

  // Quản trị: cấu hình toàn hệ thống (chi nhánh…), dành cho quản trị viên.
  m("branches", "admin", IconBranches),
  m("paymentMethods", "admin", IconPaymentMethods),
];

export const getModule = (id: ModuleId) => MODULES.find((x) => x.id === id)!;
