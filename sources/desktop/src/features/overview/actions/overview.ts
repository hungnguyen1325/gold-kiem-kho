import { authRequest } from "../../../libs/api";

/** Khớp OverviewResponse (backend features/overview): số liệu đã cộng dồn sẵn ở server. */
export interface OverviewData {
  from: string | null;
  to: string;
  kpis: { revenue: number; buyAmount: number; invoices: number; itemsSold: number };
  /** Doanh thu theo giờ (kỳ 1 ngày), ngày (≤ 90 ngày) hoặc tháng; có cả mốc trống. */
  revenue: { unit: "hour" | "day" | "month"; buckets: { label: string; value: number; invoices: number }[] };
  /** Top nhóm hàng (nhóm lá) theo số món bán. */
  topGroups: { id: string; name: string; qty: number; revenue: number }[];
  /** Tồn hiện tại (không theo kỳ), theo tuổi vàng nặng nhất trước. */
  stock: {
    items: number;
    goldWeight: number;
    capitalCost: number;
    byGoldType: { goldTypeId: string; code: string; items: number; goldWeight: number }[];
  };
  latest: {
    id: string;
    invoiceNo: string;
    invoiceDate: string;
    transactionTime: string | null;
    employeeName: string | null;
    sellAmount: number;
    buyAmount: number;
  }[];
}

/** Giá lẻ trong kỳ (cũ trước, có mốc gần nhất trước kỳ); changePercent: giá bán ra cuối so với đầu kỳ. */
export interface GoldPriceSeries {
  points: { at: string; buy: number; sell: number }[];
  changePercent: number | null;
}

export interface OverviewQuery {
  branchId: string | null;
  /** null = từ đầu dữ liệu. */
  from: string | null;
  to: string;
}

const params = (q: Record<string, string | null>) =>
  new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])).toString();

export const fetchOverview = ({ branchId, from, to }: OverviewQuery) =>
  authRequest<OverviewData>(`/overview?${params({ branchId, from, to })}`);

export const fetchGoldPriceSeries = (goldTypeId: string, from: string | null, to: string) =>
  authRequest<GoldPriceSeries>(`/overview/gold-prices?${params({ goldTypeId, from, to })}`);
