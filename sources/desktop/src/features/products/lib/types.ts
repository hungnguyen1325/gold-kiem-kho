/** Cách tính giá bán của nhóm hàng (catalog.pricing_method). */
export type PricingMethod = "GOLD_WEIGHT" | "TOTAL_WEIGHT" | "FIXED_PRICE";

/** Một thư mục của cây "Nhóm hàng" (nhiều cấp, dùng chung mọi chi nhánh); khớp ProductGroupResponse. */
export interface ProductGroup {
  id: string;
  /** null = nhóm gốc. */
  parentId: string | null;
  code: string;
  name: string;
  /** Đầu mã hàng mới của nhóm (vd. "NU18" → NU18-00521); null = lấy của nhóm cha. */
  productCodePrefix: string | null;
  pricingMethod: PricingMethod;
  /** Tuổi vàng gợi ý cho hàng mới của nhóm. */
  defaultGoldTypeId: string | null;
  sortOrder: number;
  description: string | null;
}

/** ProductGroupRequest. Mã không đổi sau khi lưu. */
export type ProductGroupInput = Omit<ProductGroup, "id" | "sortOrder">;

/**
 * - DRAFT: có trong danh mục, chưa nhập kho
 * - IN_STOCK: đã nhập kho, đang trên quầy
 * - SOLD: đã bán (giữ để tra cứu)
 * - ISSUED: đã xuất kho (trả NCC, đem nấu…); xóa phiếu xuất thì về lại IN_STOCK
 */
export type ProductStatus = "DRAFT" | "IN_STOCK" | "SOLD" | "ISSUED";

/** Hàng hóa (mỗi món một mã); khớp ProductResponse. Trọng lượng: chỉ; tiền: đồng. */
export interface Product {
  id: string;
  branchId: string;
  groupId: string;
  goldTypeId: string;
  unitId: string;
  /** Kho đang chứa (có khi đã nhập kho). */
  warehouseId: string | null;
  supplierId: string | null;
  code: string;
  subCode: string | null;
  barcode: string;
  name: string;
  /** Tên trên hóa đơn VAT. */
  vatName: string | null;
  totalWeight: number;
  stoneWeight: number;
  /** = tổng − đá (server tính). */
  goldWeight: number;
  laborFee: number;
  stoneFee: number;
  /** Giá bán đặt riêng cho món; null = tính theo bảng giá. */
  sellPrice: number | null;
  /** Giá gốc: tiền mua món hàng. */
  purchasePrice: number;
  costLaborFee: number;
  costStoneFee: number;
  /** Tiền vốn: tính trước khi vào danh mục, chỉ hiện, không sửa ở đây. */
  capitalCost: number;
  status: ProductStatus;
  /** Lần in tem gần nhất; null = chưa in. */
  tagPrintedAt: string | null;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

/** ProductRequest. Chi nhánh và mã không đổi sau khi lưu; mã vạch bỏ trống = mã hàng. */
export type ProductInput = Omit<Product, "id" | "warehouseId" | "goldWeight" | "status" | "tagPrintedAt" | "createdAt" | "createdBy" | "updatedAt" | "updatedBy">;

/** Đơn vị tính (Chiếc, Đôi, Bộ…), dùng chung; khớp UnitResponse. */
export interface Unit {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  active: boolean;
}

export interface UnitInput {
  code: string;
  name: string;
  sortOrder: number | null;
  active: boolean;
}
