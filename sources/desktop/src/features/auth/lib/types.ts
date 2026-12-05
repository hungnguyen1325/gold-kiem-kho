export interface AuthUser {
  /** uuid tài khoản (auth.accounts.uuid). */
  id: string;
  username: string;
  /** Họ tên trong hồ sơ; chưa có hồ sơ thì là tên đăng nhập. */
  displayName: string;
  email: string | null;
  phone: string | null;
}
