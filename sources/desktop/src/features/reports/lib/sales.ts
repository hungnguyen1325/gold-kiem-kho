import { useMemo } from "react";
import { fetchSalesReportLines, type SalesReportLine } from "../../sales/actions/sales";
import type { ReportProps } from "./types";
import { useAsyncData } from "./useAsyncData";

/** Dòng bán (dòng mua vào không tính vào lãi bán hàng). */
export const isSellLine = (l: SalesReportLine) => l.kind === "SELL";

/** Tiền vốn của dòng; món thiếu giá vốn coi như 0. */
export const lineCost = (l: SalesReportLine) => l.capitalCost ?? 0;

/** Tỷ suất lãi (%) trên doanh thu; 0 khi doanh thu = 0. */
export const marginPct = (profit: number, revenue: number) => (revenue > 0 ? (profit / revenue) * 100 : 0);

/**
 * Một dòng bán đã tính lãi: doanh thu thuần (đã trừ phần chiết khấu của hóa đơn chia theo tỉ lệ
 * tiền hàng) trừ tiền vốn của món.
 */
export interface SaleLine extends SalesReportLine {
  cost: number;
  /** Tiền bán thực nhận của dòng (đã trừ chiết khấu). */
  revenue: number;
  profit: number;
  margin: number;
}

/** Gắn tiền vốn, lãi và tỷ suất lãi cho từng dòng bán; bỏ dòng mua vào. */
export function buildSaleLines(lines: SalesReportLine[]): SaleLine[] {
  const groups = new Map<string, SalesReportLine[]>();
  for (const line of lines) {
    if (!isSellLine(line)) continue;
    const group = groups.get(line.invoiceId);
    if (group) group.push(line);
    else groups.set(line.invoiceId, [line]);
  }

  const result: SaleLine[] = [];
  for (const group of groups.values()) {
    const total = group.reduce((sum, line) => sum + line.amount, 0);
    const discount = Math.min(Math.max(group[0]?.discountAmount ?? 0, 0), total);
    for (const line of group) {
      const share = total > 0 ? line.amount / total : 0;
      const revenue = line.amount - discount * share;
      const cost = lineCost(line);
      const profit = revenue - cost;
      result.push({ ...line, cost, revenue, profit, margin: marginPct(profit, revenue) });
    }
  }

  return result.sort(
    (a, b) =>
      b.invoiceDate.localeCompare(a.invoiceDate) ||
      b.invoiceNo.localeCompare(a.invoiceNo) ||
      a.lineNo - b.lineNo,
  );
}

/** Lãi lỗ của một hóa đơn, gộp từ các dòng bán. */
export interface InvoiceProfit {
  transactionTime?: string | null;
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string | null;
  staffName: string | null;
  items: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
}

/** Tổng hợp lãi lỗ theo từng hóa đơn, mới nhất trước. */
export function invoiceProfits(lines: SaleLine[]): InvoiceProfit[] {
  const map = new Map<string, InvoiceProfit>();
  for (const line of lines) {
    const row = map.get(line.invoiceId) ?? {
      id: line.invoiceId,
      invoiceNo: line.invoiceNo,
      invoiceDate: line.invoiceDate,
      transactionTime: line.transactionTime,
      customerName: line.customerName,
      staffName: line.staffName,
      items: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      margin: 0,
    };
    row.items += line.qty;
    row.revenue += line.revenue;
    row.cost += line.cost;
    row.profit += line.profit;
    map.set(line.invoiceId, row);
  }
  return [...map.values()]
    .map((row) => ({ ...row, margin: marginPct(row.profit, row.revenue) }))
    .sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.invoiceNo.localeCompare(a.invoiceNo));
}

/** Lãi gộp của một mặt hàng, gộp các món cùng tên và tuổi vàng. */
export interface ProductProfit {
  id: string;
  code: string;
  name: string;
  groupName: string | null;
  invoices: number;
  qty: number;
  goldWeight: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  /** Giá bán bình quân một món (doanh thu / số món). */
  avgRevenue: number;
  /** Tiền vốn bình quân một món. */
  avgCost: number;
}

/** Tổng hợp lãi theo từng mặt hàng; lãi = tiền bán − tiền vốn. */
export function productProfits(lines: SaleLine[]): ProductProfit[] {
  interface Acc extends ProductProfit {
    invoiceIds: Set<string>;
  }
  const map = new Map<string, Acc>();
  for (const line of lines) {
    const key = `${line.name.trim().toLocaleLowerCase("vi")}|${line.goldTypeCode ?? ""}`;
    const row =
      map.get(key) ??
      ({
        id: key,
        code: line.code,
        name: line.name,
        groupName: line.productGroupName,
        invoices: 0,
        qty: 0,
        goldWeight: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        margin: 0,
        avgRevenue: 0,
        avgCost: 0,
        invoiceIds: new Set<string>(),
      } satisfies Acc);
    row.invoiceIds.add(line.invoiceId);
    row.qty += line.qty;
    row.goldWeight += line.goldWeight;
    row.revenue += line.revenue;
    row.cost += line.cost;
    row.profit += line.profit;
    map.set(key, row);
  }
  return [...map.values()]
    .map(({ invoiceIds, ...row }) => ({
      ...row,
      invoices: invoiceIds.size,
      margin: marginPct(row.profit, row.revenue),
      avgRevenue: row.qty > 0 ? row.revenue / row.qty : 0,
      avgCost: row.qty > 0 ? row.cost / row.qty : 0,
    }))
    .sort((a, b) => b.profit - a.profit);
}

/** Tải toàn bộ dòng hóa đơn trong kỳ và gắn tiền vốn / lãi cho từng dòng bán. */
export function useSaleLines({ branchId, period, refreshKey }: ReportProps) {
  const state = useAsyncData<SalesReportLine[]>(
    [],
    () => fetchSalesReportLines({ branchId, from: period.from, to: period.to }),
    [branchId, period.from, period.to, refreshKey],
  );
  const data = useMemo(() => buildSaleLines(state.data), [state.data]);
  return { ...state, data };
}
