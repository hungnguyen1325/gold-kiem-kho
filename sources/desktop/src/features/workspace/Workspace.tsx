import { memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import AppHeader from "../../components/layout/AppHeader";
import { useToast } from "../../components/ui/Toast";
import AssistantPanel from "../assistant/AssistantPanel";
import { AssistantPanelProvider, useAssistantPanel } from "../assistant/lib/AssistantPanelProvider";
import { useAuth } from "../auth/lib/AuthProvider";
import BranchPicker from "../branches/components/BranchPicker";
import { BranchProvider } from "../branches/lib/BranchProvider";
import Cashbook from "../finance/Cashbook";
import type { ModuleId } from "../modules/lib/modules";
import { refreshPriceBoard } from "../priceList/lib/feed";
import Products from "../products/Products";
import ChangePasswordDialog from "../profile/components/ChangePasswordDialog";
import ProfileDialog from "../profile/components/ProfileDialog";
import AppLauncher from "./components/AppLauncher";
import ComingSoon from "./components/ComingSoon";
import FunctionsTab from "./components/FunctionsTab";
import SmartSearch from "./components/SmartSearch";
import TabPanel from "./components/TabPanel";
import TabStrip from "./components/TabStrip";
import { HOME_TAB } from "./lib/tabs";
import useTabs from "./lib/useTabs";
import { MODULE_SCREENS } from "./lib/screens";

/** Signed-in shell: header, Chrome-like tabs and one panel per open module. */
export default function Workspace() {
  return (
    <BranchProvider>
      <WithAssistant />
    </BranchProvider>
  );
}

/** Khung trợ lý cần biết tab đang mở, nên trạng thái tab nằm ngoài provider. */
function WithAssistant() {
  const tabs = useTabs();
  return (
    <AssistantPanelProvider activeModule={tabs.active}>
      <WorkspaceShell tabs={tabs} />
    </AssistantPanelProvider>
  );
}

/**
 * Màn hình của một tab. memo: đổi tab chỉ đổi tab nào hiện / ẩn, không vẽ lại các màn đang mở
 * (màn nhiều dữ liệu vẽ lại rất nặng). openTab từ useTabs không đổi giữa các lần render.
 */
const ModuleScreen = memo(function ModuleScreen({ id, openTab }: { id: ModuleId; openTab: (id: ModuleId) => void }) {
  if (id === "cashbook") return <Cashbook onConfigureAccounts={() => openTab("paymentMethods")} />;
  if (id === "products") return <Products onOpenReceipts={() => openTab("receipts")} />;
  const Screen = MODULE_SCREENS[id];
  return Screen ? <Screen /> : <ComingSoon module={id} />;
});

function WorkspaceShell({ tabs: tabState }: { tabs: ReturnType<typeof useTabs> }) {
  const { t } = useTranslation();
  const { user, logout, updateUser } = useAuth();
  const toast = useToast();
  const { tabs, active, openTab, closeTab, activate } = tabState;
  const assistant = useAssistantPanel();
  // "Trợ lý AI" không còn là tab: chọn nó ở tìm kiếm / danh sách chức năng là mở khung.
  const openModule = (id: ModuleId) => (id === "assistant" ? assistant.setOpen(true) : openTab(id));
  const [accountDialog, setAccountDialog] = useState<"profile" | "password" | null>(null);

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
        onOpenProfile={() => setAccountDialog("profile")}
        onChangePassword={() => setAccountDialog("password")}
        onOpenMenu={() => activate(HOME_TAB)}
        onOpenTool={(id) => (id === "assistant" ? assistant.toggle() : openTab(id))}
        search={<SmartSearch onOpen={openModule} />}
        apps={<AppLauncher onOpen={openModule} onShowAll={() => activate(HOME_TAB)} />}
      />

      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <TabStrip tabs={tabs} active={active} onActivate={activate} onClose={closeTab} />

          <TabPanel id={HOME_TAB} active={active}>
            <FunctionsTab userName={user?.displayName} onOpen={openModule} />
          </TabPanel>
          {tabs.map((id) => {
            return (
              <TabPanel key={id} id={id} active={active}>
                <ModuleScreen id={id} openTab={openTab} />
              </TabPanel>
            );
          })}
        </div>
        <AssistantPanel />
      </div>

      {accountDialog === "profile" && (
        <ProfileDialog
          onClose={() => setAccountDialog(null)}
          onChangePassword={() => setAccountDialog("password")}
          onSaved={(p) => {
            updateUser(p);
            setAccountDialog(null);
            toast.success(t("profile.saved"));
          }}
        />
      )}
      {accountDialog === "password" && (
        <ChangePasswordDialog
          onClose={() => setAccountDialog(null)}
          onSaved={() => {
            setAccountDialog(null);
            toast.success(t("profile.passwordChanged"));
          }}
        />
      )}
    </div>
  );
}
