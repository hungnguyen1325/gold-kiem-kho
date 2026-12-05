import { ApiError, request, requestRaw, type RequestOptions } from "./client";

/**
 * Token của phiên đăng nhập hiện tại: chỉ giữ trong bộ nhớ, đóng app là mất.
 * (Lưu bền / mã hóa token sẽ làm cùng phần bảo mật cấu hình.)
 */
export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

let tokens: Tokens | null = null;
let refreshing: Promise<void> | null = null;
const expiredListeners = new Set<() => void>();

export function setTokens(next: Tokens | null) {
  tokens = next;
}

/** Gọi `listener` khi refresh token hết hạn / bị từ chối (phải đăng nhập lại). Trả hàm hủy đăng ký. */
export function onSessionExpired(listener: () => void) {
  expiredListeners.add(listener);
  return () => {
    expiredListeners.delete(listener);
  };
}

/**
 * Gọi API cần đăng nhập: gắn access token; nếu bị 401 (access token hết hạn)
 * thì làm mới token một lần rồi gọi lại.
 */
export async function authRequest<T>(path: string, options: Omit<RequestOptions, "token"> = {}): Promise<T> {
  if (!tokens) throw new ApiError(401, "Not signed in");
  try {
    return await request<T>(path, { ...options, token: tokens.accessToken });
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401)) throw err;
    await refreshTokens();
    return request<T>(path, { ...options, token: tokens!.accessToken });
  }
}

interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

/** Refresh only before a stream opens; never replay partially received responses. */
export async function authStream(path: string, options: Omit<RequestOptions, "token">): Promise<Response> {
  if (!tokens) throw new ApiError(401, "Not signed in");
  try {
    return await requestRaw(path, { ...options, token: tokens.accessToken });
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 401)) throw err;
    await refreshTokens();
    return requestRaw(path, { ...options, token: tokens!.accessToken });
  }
}

/** Nhiều request cùng gặp 401 chỉ gây ra một lần gọi /auth/refresh. */
function refreshTokens(): Promise<void> {
  refreshing ??= (async () => {
    const current = tokens;
    if (!current) throw new ApiError(401, "Not signed in");
    try {
      const res = await request<RefreshResponse>("/auth/refresh", {
        method: "POST",
        body: { refreshToken: current.refreshToken },
      });
      tokens = { accessToken: res.accessToken, refreshToken: res.refreshToken };
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        tokens = null;
        expiredListeners.forEach((listener) => listener());
      }
      throw err;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}
