import type { LucideIcon } from "lucide-react";
import { Activity, BadgeDollarSign, Boxes, Handshake, Hourglass, PackagePlus, Percent, ReceiptText, ScrollText, TrendingUp, UserRound, Users, Wallet } from "lucide-react";
import type { TranslationKeys } from "../../../libs/i18n";

export type ReportGroupId = "sales" | "purchases" | "inventory" | "finance";

export type ReportId =
  | "salesLedger"
  | "salesSummary"
  | "productProfit"
  | "revenue"
  | "invoices"
  | "staff"
  | "customers"
  | "purchases"
  | "suppliers"
  | "inventory"
  | "aging"
  | "cashflow"
  | "price";

export interface ReportDef {
  id: ReportId;
  group: ReportGroupId;
  icon: LucideIcon;
  label: TranslationKeys;
  desc: TranslationKeys;
  /** Báo cáo lấy số liệu hiện tại, không lọc theo kỳ. */
  live?: boolean;
}

export const REPORT_GROUPS: { id: ReportGroupId; label: TranslationKeys }[] = [
  { id: "sales", label: "reports.group.sales" },
  { id: "purchases", label: "reports.group.purchases" },
  { id: "inventory", label: "reports.group.inventory" },
  { id: "finance", label: "reports.group.finance" },
];

/** Toàn bộ báo cáo, theo nhóm và thứ tự hiển thị ở cột trái. */
export const REPORTS: ReportDef[] = [
  { id: "salesLedger", group: "sales", icon: ScrollText, label: "reports.ledger.label", desc: "reports.ledger.desc" },
  { id: "salesSummary", group: "sales", icon: BadgeDollarSign, label: "reports.summary.label", desc: "reports.summary.desc" },
  { id: "productProfit", group: "sales", icon: Percent, label: "reports.productProfit.label", desc: "reports.productProfit.desc" },
  { id: "revenue", group: "sales", icon: TrendingUp, label: "reports.revenue.label", desc: "reports.revenue.desc" },
  { id: "invoices", group: "sales", icon: ReceiptText, label: "reports.invoices.label", desc: "reports.invoices.desc" },
  { id: "staff", group: "sales", icon: UserRound, label: "reports.staff.label", desc: "reports.staff.desc" },
  { id: "customers", group: "sales", icon: Users, label: "reports.customers.label", desc: "reports.customers.desc" },

  { id: "purchases", group: "purchases", icon: PackagePlus, label: "reports.purchases.label", desc: "reports.purchases.desc" },
  { id: "suppliers", group: "purchases", icon: Handshake, label: "reports.suppliers.label", desc: "reports.suppliers.desc" },

  { id: "inventory", group: "inventory", icon: Boxes, label: "reports.inventory.label", desc: "reports.inventory.desc", live: true },
  { id: "aging", group: "inventory", icon: Hourglass, label: "reports.aging.label", desc: "reports.aging.desc", live: true },

  { id: "cashflow", group: "finance", icon: Wallet, label: "reports.cashflow.label", desc: "reports.cashflow.desc" },
  { id: "price", group: "finance", icon: Activity, label: "reports.price.label", desc: "reports.price.desc" },
];

export const getReport = (id: ReportId) => REPORTS.find((r) => r.id === id) ?? REPORTS[0];
