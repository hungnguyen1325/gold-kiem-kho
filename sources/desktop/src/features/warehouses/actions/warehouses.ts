import { authRequest } from "../../../libs/api";
import type { Warehouse, WarehouseInput } from "../lib/types";

/** GET /warehouses: kho chưa xóa của mọi chi nhánh, theo chi nhánh rồi theo mã. */
export function fetchWarehouses(): Promise<Warehouse[]> {
  return authRequest<Warehouse[]>("/warehouses");
}

export function createWarehouse(input: WarehouseInput): Promise<Warehouse> {
  return authRequest<Warehouse>("/warehouses", { method: "POST", body: input });
}

export function updateWarehouse(id: string, input: WarehouseInput): Promise<Warehouse> {
  return authRequest<Warehouse>(`/warehouses/${id}`, { method: "PUT", body: input });
}

/** Xóa mềm. Server từ chối kho còn hàng tồn. */
export function deleteWarehouse(id: string): Promise<void> {
  return authRequest<void>(`/warehouses/${id}`, { method: "DELETE" });
}
