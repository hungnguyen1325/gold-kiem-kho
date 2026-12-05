import { authRequest } from "../../../libs/api";
import type { Branch, BranchInput } from "../lib/types";

/** GET /branches: mọi chi nhánh chưa xóa (active = true: chỉ đang hoạt động). Chi nhánh chính đứng đầu. */
export function fetchBranches(onlyActive = false): Promise<Branch[]> {
  return authRequest<Branch[]>(onlyActive ? "/branches?active=true" : "/branches");
}

export function createBranch(input: BranchInput): Promise<Branch> {
  return authRequest<Branch>("/branches", { method: "POST", body: input });
}

export function updateBranch(id: string, input: BranchInput): Promise<Branch> {
  return authRequest<Branch>(`/branches/${id}`, { method: "PUT", body: input });
}

/** Đặt làm chi nhánh chính; chi nhánh chính cũ thành chi nhánh thường. */
export function setMainBranch(id: string): Promise<Branch> {
  return authRequest<Branch>(`/branches/${id}/main`, { method: "PATCH" });
}

/** Xóa mềm. Server từ chối xóa chi nhánh chính. */
export function deleteBranch(id: string): Promise<void> {
  return authRequest<void>(`/branches/${id}`, { method: "DELETE" });
}
