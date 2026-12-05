/** Doanh thu của một ngày từ API tổng quan. */
export interface RevenueDay {
  /** ISO date (yyyy-mm-dd). */
  date: string;
  revenue: number;
  invoices: number;
}

/** Một mặt hàng bán chạy trong kỳ. */
export interface TopProduct {
  id: string;
  code: string;
  name: string;
  qty: number;
  revenue: number;
}

export interface SalesSummary {
  revenue: RevenueDay[];
  topProducts: TopProduct[];
}

/**
 * Backend chưa có module bán hàng (hóa đơn) nên chưa có số liệu doanh thu và hàng bán chạy.
 * Giữ rỗng — không dùng dữ liệu giả; thay bằng dữ liệu API khi backend sẵn sàng.
 */
export const EMPTY_SALES: SalesSummary = { revenue: [], topProducts: [] };
