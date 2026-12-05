import type { ComponentType } from "react";
import type { ModuleId } from "../../modules/lib/modules";
import Branches from "../../branches/Branches";
import Warehouses from "../../warehouses/Warehouses";
import Employees from "../../employees/Employees";
import Cashbook from "../../finance/Cashbook";
import Ledger from "../../finance/Ledger";
import PaymentMethods from "../../finance/PaymentMethods";
import Overview from "../../overview/Overview";
import Customers from "../../partners/Customers";
import Suppliers from "../../partners/Suppliers";
import PriceList from "../../priceList/PriceList";
import Products from "../../products/Products";
import Receipts from "../../receipts/Receipts";
import Relabel from "../../relabel/Relabel";
import Reports from "../../reports/Reports";
import Sales from "../../sales/Sales";
import Stock from "../../stock/Stock";
import Issues from "../../stockDocs/Issues";
import Stocktakes from "../../stockDocs/Stocktakes";
import Transfers from "../../stockDocs/Transfers";

/** Root screen of each module (features/<module>/<Module>.tsx). Modules not listed show "coming soon". */
export const MODULE_SCREENS: Partial<Record<ModuleId, ComponentType>> = {
  overview: Overview,
  sales: Sales,
  products: Products,
  receipts: Receipts,
  stock: Stock,
  relabel: Relabel,
  issues: Issues,
  transfer: Transfers,
  stocktake: Stocktakes,
  cashbook: Cashbook,
  ledger: Ledger,
  employees: Employees,
  paymentMethods: PaymentMethods,
  branches: Branches,
  warehouses: Warehouses,
  customers: Customers,
  suppliers: Suppliers,
  priceList: PriceList,
  reports: Reports,
};

/** Chức năng đã có màn hình. Chưa có thì hiện xám ("Chưa phát triển") và không mở được. */
export const isBuilt = (id: ModuleId) => id in MODULE_SCREENS;
