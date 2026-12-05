/** Giá đang áp dụng / một lần đổi giá của một tuổi vàng; khớp GoldPriceResponse (features/catalog/dtos). Tiền: đồng / chỉ. */
export interface GoldPrice {
  retailBuyPrice: number;
  retailSellPrice: number;
  wholesaleBuyPrice: number;
  wholesaleSellPrice: number;
  effectiveAt: string;
  createdBy: string | null;
}

/** Tuổi vàng kèm giá đang áp dụng (null = chưa có giá); khớp GoldTypeResponse. */
export interface GoldType {
  id: string;
  code: string;
  name: string;
  /** Hàm lượng ‰ (999.9, 750…). */
  purity: number;
  sortOrder: number;
  active: boolean;
  price: GoldPrice | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

/** GoldTypeRequest. Mã không đổi sau khi lưu; sortOrder null = cuối danh sách (thêm) / giữ nguyên (sửa). */
export interface GoldTypeInput {
  code: string;
  name: string;
  purity: number;
  sortOrder: number | null;
  active: boolean;
}

export type PriceFields = Pick<GoldPrice, "retailBuyPrice" | "retailSellPrice" | "wholesaleBuyPrice" | "wholesaleSellPrice">;

/** GoldPriceBoardRequest: giá mới của nhiều tuổi vàng, cùng một thời điểm hiệu lực (null = ngay bây giờ). */
export interface PriceBoardInput {
  effectiveAt: string | null;
  items: (PriceFields & { goldTypeId: string })[];
}

export const PRICE_KEYS: (keyof PriceFields)[] = ["retailBuyPrice", "retailSellPrice", "wholesaleBuyPrice", "wholesaleSellPrice"];
