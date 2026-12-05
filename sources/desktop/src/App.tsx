import { ToastProvider } from "./components/ui/Toast";
import Auth from "./features/auth/Auth";
import { AuthProvider, useAuth } from "./features/auth/lib/AuthProvider";
import Workspace from "./features/workspace/Workspace";

function Screen() {
  const { user } = useAuth();
  return user ? <Workspace /> : <Auth />;
}

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <div className="h-screen overflow-hidden">
          <Screen />
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
