import { authRequest } from "../../../libs/api";
import type { WarehouseGroup, WarehouseGroupInput } from "../lib/types";

/** GET /warehouse-groups: mọi nhóm kho (dùng chung cho các chi nhánh), theo tên. */
export function fetchWarehouseGroups(): Promise<WarehouseGroup[]> {
  return authRequest<WarehouseGroup[]>("/warehouse-groups");
}

export function createWarehouseGroup(input: WarehouseGroupInput): Promise<WarehouseGroup> {
  return authRequest<WarehouseGroup>("/warehouse-groups", { method: "POST", body: input });
}

/** Sửa tên, mô tả (chi nhánh và mã giữ nguyên). */
export function updateWarehouseGroup(id: string, input: WarehouseGroupInput): Promise<WarehouseGroup> {
  return authRequest<WarehouseGroup>(`/warehouse-groups/${id}`, { method: "PUT", body: input });
}

/** Xóa mềm. Server từ chối nhóm còn kho. */
export function deleteWarehouseGroup(id: string): Promise<void> {
  return authRequest<void>(`/warehouse-groups/${id}`, { method: "DELETE" });
}
