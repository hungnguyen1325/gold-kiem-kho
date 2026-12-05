import { authRequest, crud } from "../../../libs/api";
import type { Product, ProductGroup, ProductGroupInput, ProductInput, Unit, UnitInput } from "../lib/types";

/** /product-groups: cây nhóm hàng (dùng chung). Không xóa được nhóm còn nhóm con hoặc còn hàng. */
export const productGroupsApi = crud<ProductGroup, ProductGroupInput>("/product-groups");
/** /products: lọc ?branchId=&groupId=&status=&keyword=. Chỉ xóa được hàng chưa nhập kho. */
export const productsApi = crud<Product, ProductInput>("/products");
/** /units: đơn vị tính (dùng chung). Đơn vị đã có hàng dùng thì không xóa được. */
export const unitsApi = crud<Unit, UnitInput>("/units");

/** Nhập kho: hàng chưa nhập kho (cùng chi nhánh với kho) vào một kho; có thể ghi nhà cung cấp cho cả lô. */
export function receiveProducts(productIds: string[], warehouseId: string, supplierId: string | null): Promise<Product[]> {
  return authRequest<Product[]>("/products/receive", { method: "POST", body: { productIds, warehouseId, supplierId } });
}

/** Ghi nhận đã in tem cho các món hàng. */
export function markTagsPrinted(productIds: string[]): Promise<Product[]> {
  return authRequest<Product[]>("/products/tags-printed", { method: "POST", body: { productIds } });
}

/** Cấp trước `count` cặp mã hàng + mã vạch chưa có trong chi nhánh (bỏ qua các mã đang dùng trên màn hình nhưng chưa lưu). */
export function allocateCodes(
  branchId: string,
  groupId: string,
  count: number,
  excludeCodes: string[],
  excludeBarcodes: string[],
): Promise<{ code: string; barcode: string }[]> {
  return authRequest("/products/codes", { method: "POST", body: { branchId, groupId, count, excludeCodes, excludeBarcodes } });
}
