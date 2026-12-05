import { authRequest } from "../../../libs/api";
import type { BranchGroup } from "../lib/types";

/** GET /branch-groups: mọi nhóm, dạng phẳng, theo thứ tự hiển thị. */
export function fetchBranchGroups(): Promise<BranchGroup[]> {
  return authRequest<BranchGroup[]>("/branch-groups");
}

export function createBranchGroup(parentId: string | null, name: string): Promise<BranchGroup> {
  return authRequest<BranchGroup>("/branch-groups", { method: "POST", body: { parentId, name } });
}

/** Đổi tên (giữ nguyên nhóm cha). */
export function renameBranchGroup(group: BranchGroup, name: string): Promise<BranchGroup> {
  return authRequest<BranchGroup>(`/branch-groups/${group.id}`, { method: "PUT", body: { parentId: group.parentId, name } });
}

/** Xóa mềm. Server từ chối nhóm còn nhóm con hoặc chi nhánh. */
export function deleteBranchGroup(id: string): Promise<void> {
  return authRequest<void>(`/branch-groups/${id}`, { method: "DELETE" });
}
