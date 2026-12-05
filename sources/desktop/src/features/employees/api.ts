import { authRequest, crud } from "../../libs/api";

export type AccountStatus = "ACTIVE" | "LOCKED" | "DISABLED";
export type Gender = "MALE" | "FEMALE" | "OTHER";

/** Nhân viên = tài khoản đăng nhập + hồ sơ; khớp EmployeeResponse. `self`: chính người đang đăng nhập. */
export interface Employee {
  id: string;
  username: string;
  status: AccountStatus;
  lastLoginAt: string | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  gender: Gender | null;
  birthDate: string | null;
  address: string | null;
  createdAt: string;
  updatedAt: string;
  self: boolean;
}

/** Tên đăng nhập và mật khẩu chỉ dùng khi thêm; sửa thì giữ nguyên tên đăng nhập. */
export interface EmployeeInput {
  username: string | null;
  password: string | null;
  fullName: string;
  phone: string | null;
  email: string | null;
  gender: Gender | null;
  birthDate: string | null;
  address: string | null;
  status: AccountStatus;
}

/** Phần hồ sơ cá nhân (dùng chung cho sửa nhân viên và tự sửa thông tin); khớp ProfileRequest. */
export type ProfileInput = Pick<EmployeeInput, "fullName" | "phone" | "email" | "gender" | "birthDate" | "address">;

export const employeesApi = crud<Employee, EmployeeInput>("/employees");

export function resetPassword(id: string, password: string): Promise<void> {
  return authRequest<void>(`/employees/${id}/password`, { method: "PUT", body: { password } });
}
