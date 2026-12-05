import { ApiError, request, type Tokens } from "../../../libs/api";
import type { AuthUser } from "../lib/types";

/** Sai tên đăng nhập hoặc mật khẩu (401): một lỗi chung, không lộ phần nào sai. */
export class InvalidCredentialsError extends Error {}

/** Mật khẩu đúng nhưng tài khoản bị khóa hoặc vô hiệu hóa (403). `message` là thông báo của server. */
export class AccountBlockedError extends Error {}

export interface LoginResult {
  user: AuthUser;
  tokens: Tokens;
}

/** Khớp AccountInfo / AuthResponse của backend (features/auth/dtos). */
export interface AccountInfo {
  id: string;
  username: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  refreshExpiresIn: number;
  account: AccountInfo;
}

export function toAuthUser(account: AccountInfo): AuthUser {
  return {
    id: account.id,
    username: account.username,
    displayName: account.fullName?.trim() || account.username,
    email: account.email,
    phone: account.phone,
  };
}

/**
 * POST /auth/login: server đối chiếu mật khẩu (Spring Security, bcrypt).
 * Chỉ kiểm tra và trả về kết quả, chưa mở phiên (xem AuthProvider.startSession).
 * Lỗi: InvalidCredentialsError, AccountBlockedError, NetworkError, ApiError.
 */
export async function login(username: string, password: string): Promise<LoginResult> {
  try {
    const res = await request<LoginResponse>("/auth/login", { method: "POST", body: { username, password } });
    return {
      user: toAuthUser(res.account),
      tokens: { accessToken: res.accessToken, refreshToken: res.refreshToken },
    };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) throw new InvalidCredentialsError();
    if (err instanceof ApiError && err.status === 403) throw new AccountBlockedError(err.message);
    throw err;
  }
}
