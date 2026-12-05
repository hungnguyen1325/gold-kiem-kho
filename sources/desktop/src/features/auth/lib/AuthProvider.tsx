import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useToast } from "../../../components/ui/Toast";
import { onSessionExpired, setTokens } from "../../../libs/api";
import { login, toAuthUser, type AccountInfo, type LoginResult } from "../actions/login";
import type { AuthUser } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  /** Gọi API đăng nhập; trả về tài khoản + token, hoặc ném lỗi (xem actions/login). Chưa mở phiên. */
  verify: (username: string, password: string) => Promise<LoginResult>;
  /** Mở phiên cho kết quả của `verify` (để UI chạy hiệu ứng thành công trước). */
  startSession: (result: LoginResult) => void;
  logout: () => void;
  /** Thay thông tin tài khoản đang đăng nhập (sau khi tự sửa hồ sơ). */
  updateUser: (account: AccountInfo) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Trạng thái phiên. Gọi server nằm ở `../actions`; component chỉ dùng `useAuth()`. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [user, setUser] = useState<AuthUser | null>(null);

  const startSession = useCallback((result: LoginResult) => {
    setTokens(result.tokens);
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    setTokens(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((account: AccountInfo) => setUser(toAuthUser(account)), []);

  // Refresh token hết hạn / tài khoản bị khóa giữa chừng: về màn hình đăng nhập.
  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        toast.warning(t("auth.sessionExpired"));
      }),
    [t, toast],
  );

  const value = useMemo(() => ({ user, verify: login, startSession, logout, updateUser }), [user, startSession, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
