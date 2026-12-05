import { useState } from "react";
import LanguageSwitcher from "../../components/ui/LanguageSwitcher";
import TitleBar from "../../components/win/TitleBar";
import BrandPanel from "./components/BrandPanel";
import ForgotPanel from "./components/ForgotPanel";
import LoginForm from "./components/LoginForm";

/** Signed-out screen: brand panel + sign-in form (or the "forgot password" help). */
export default function Auth() {
  const [view, setView] = useState<"login" | "forgot">("login");
  const [leaving, setLeaving] = useState(false);

  return (
    <div className={`flex h-full flex-col bg-ivory ${leaving ? "animate-login-out" : ""}`}>
      <div className="shrink-0 border-b border-line bg-paper">
        <TitleBar variant="transparent" end={<LanguageSwitcher />} />
      </div>

      <div className="flex min-h-0 flex-1">
        <BrandPanel />
        <main className="flex flex-1 items-center justify-center overflow-auto px-6 py-10">
          <div className="w-full max-w-[400px]">
            {view === "login" ? (
              <LoginForm onForgot={() => setView("forgot")} onLeave={() => setLeaving(true)} />
            ) : (
              <ForgotPanel onBack={() => setView("login")} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
