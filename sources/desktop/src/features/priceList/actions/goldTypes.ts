import { authRequest, crud } from "../../../libs/api";
import type { GoldPrice, GoldType, GoldTypeInput, PriceBoardInput } from "../lib/types";

/** /gold-types: tuổi vàng chưa xóa (theo thứ tự hiển thị) kèm giá đang áp dụng. Không xóa được tuổi vàng đã có hàng dùng. */
export const goldTypesApi = crud<GoldType, GoldTypeInput>("/gold-types");

/** Lịch sử giá (mới nhất trước, tối đa 200 lần). */
export function fetchPriceHistory(id: string): Promise<GoldPrice[]> {
  return authRequest<GoldPrice[]>(`/gold-types/${id}/prices`);
}

/** Cập nhật giá nhiều tuổi vàng một lần; trả về danh sách tuổi vàng với giá mới. */
export function updatePrices(input: PriceBoardInput): Promise<GoldType[]> {
  return authRequest<GoldType[]>("/gold-types/prices", { method: "POST", body: input });
}
