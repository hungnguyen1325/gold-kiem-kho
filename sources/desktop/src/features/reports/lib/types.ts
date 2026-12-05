import type { Period } from "./period";

/** Đầu vào chung của báo cáo có lọc theo kỳ. */
export interface ReportProps {
  branchId: string | null;
  period: Period;
  refreshKey: number;
}

/** Đầu vào của báo cáo lấy số liệu hiện tại (tồn kho, tuổi hàng). */
export interface LiveReportProps {
  branchId: string | null;
  refreshKey: number;
}
