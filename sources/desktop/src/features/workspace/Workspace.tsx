import { useEffect, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import AppHeader from "../../components/layout/AppHeader";
import { useToast } from "../../components/ui/Toast";
import { useAuth } from "../auth/lib/AuthProvider";
import Branches from "../branches/Branches";
import Warehouses from "../warehouses/Warehouses";
import BranchPicker from "../branches/components/BranchPicker";
import { BranchProvider } from "../branches/lib/BranchProvider";
import type { ModuleId } from "../modules/lib/modules";
import Employees from "../employees/Employees";
import Cashbook from "../finance/Cashbook";
import Ledger from "../finance/Ledger";
import PaymentMethods from "../finance/PaymentMethods";
import Overview from "../overview/Overview";
import Customers from "../partners/Customers";
import Suppliers from "../partners/Suppliers";
import PriceList from "../priceList/PriceList";
import { refreshPriceBoard } from "../priceList/lib/feed";
import Products from "../products/Products";
import Receipts from "../receipts/Receipts";
import Relabel from "../relabel/Relabel";
import Reports from "../reports/Reports";
import Sales from "../sales/Sales";
import Stock from "../stock/Stock";
import Issues from "../stockDocs/Issues";
import Stocktakes from "../stockDocs/Stocktakes";
import Transfers from "../stockDocs/Transfers";
import AppLauncher from "./components/AppLauncher";
import ComingSoon from "./components/ComingSoon";
import FunctionsTab from "./components/FunctionsTab";
import SmartSearch from "./components/SmartSearch";
import TabPanel from "./components/TabPanel";
import TabStrip from "./components/TabStrip";
import { HOME_TAB } from "./lib/tabs";
import useTabs from "./lib/useTabs";

/** Root screen of each module (features/<module>/<Module>.tsx). Modules not listed show "coming soon". */
const MODULE_SCREENS: Partial<Record<ModuleId, ComponentType>> = {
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

/** Signed-in shell: header, Chrome-like tabs and one panel per open module. */
export default function Workspace() {
  return (
    <BranchProvider>
      <WorkspaceShell />
    </BranchProvider>
  );
}

function WorkspaceShell() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const toast = useToast();
  const { tabs, active, openTab, closeTab, activate } = useTabs();

  // Bảng giá đang áp dụng cho màn Bán hàng (trang Bảng giá cập nhật lại mỗi khi tải / đổi giá).
  useEffect(() => {
    void refreshPriceBoard();
  }, []);

  return (
    <div className="flex h-full flex-col">
      <AppHeader
        branch={<BranchPicker />}
        userName={user?.displayName}
        onLogout={() => {
          logout();
          toast.info(t("auth.loggedOut"), { description: t("auth.loggedOut.desc") });
        }}
        onOpenMenu={() => activate(HOME_TAB)}
        onOpenSettings={() => openTab("settings")}
        search={<SmartSearch onOpen={openTab} />}
        apps={<AppLauncher onOpen={openTab} onShowAll={() => activate(HOME_TAB)} />}
      />

      <TabStrip tabs={tabs} active={active} onActivate={activate} onClose={closeTab} />

      <TabPanel id={HOME_TAB} active={active}>
        <FunctionsTab userName={user?.displayName} onOpen={openTab} />
      </TabPanel>
      {tabs.map((id) => {
        const Screen = MODULE_SCREENS[id];
        return (
          <TabPanel key={id} id={id} active={active}>
            {Screen ? <Screen /> : <ComingSoon module={id} />}
          </TabPanel>
        );
      })}
    </div>
  );
}
