import { authRequest } from "../../../libs/api";

export type IssueReason = "RETURN_SUPPLIER" | "MELT" | "DAMAGED" | "OTHER";

/** Một dòng phiếu xuất kho kèm đầu phiếu và thông tin món. */
export interface IssueReportLine {
  issueId: string;
  issueNo: string;
  issueDate: string;
  reason: IssueReason;
  supplierId: string | null;
  supplierName: string | null;
  branchId: string;
  note: string | null;
  lineNo: number;
  productId: string;
  productGroupId: string;
  productGroupName: string;
  code: string;
  subCode: string | null;
  name: string;
  goldTypeCode: string;
  goldTypeName: string;
  warehouseId: string;
  warehouseName: string;
  totalWeight: number;
  stoneWeight: number;
  goldWeight: number;
  capitalCost: number;
}

export interface IssueReportLineQuery {
  branchId?: string | null;
  from?: string | null;
  to?: string | null;
}

/** Toàn bộ dòng phiếu xuất trong kỳ cho báo cáo xuất kho. */
export function fetchIssueReportLines(query: IssueReportLineQuery = {}): Promise<IssueReportLine[]> {
  const q = Object.entries(query).filter((e): e is [string, string] => !!e[1] && !!String(e[1]).trim());
  return authRequest<IssueReportLine[]>(q.length ? `/issues/report-lines?${new URLSearchParams(q)}` : "/issues/report-lines");
}
