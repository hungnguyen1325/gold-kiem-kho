import type { Product } from "../../products/lib/types";
import type { LineDraft } from "./types";

const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Trọng lượng vàng = tổng − đá. */
export const goldOf = (l: Pick<LineDraft, "totalWeight" | "stoneWeight">) => round4(l.totalWeight - l.stoneWeight);

/** Bỏ sai số dấu phẩy động của JS; giữ đủ 6 số lẻ như cột tiền vốn (không làm tròn tiền). */
const exact6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** Tiền vốn = giá mua (đ/chỉ) × trọng lượng vàng + công gốc + đá gốc, không làm tròn (server tính lại khi lưu). */
export const capitalOf = (l: Pick<LineDraft, "purchasePrice" | "costLaborFee" | "costStoneFee" | "totalWeight" | "stoneWeight">) =>
  exact6(l.purchasePrice * goldOf(l) + l.costLaborFee + l.costStoneFee);

export interface ReceiptTotals {
  count: number;
  totalWeight: number;
  stoneWeight: number;
  goldWeight: number;
  /** Tổng tiền vốn = phải trả nhà cung cấp. */
  cost: number;
  sell: number;
}

export function totalsOf(lines: LineDraft[]): ReceiptTotals {
  const sum = (f: (l: LineDraft) => number) => lines.reduce((s, l) => s + f(l), 0);
  return {
    count: lines.length,
    totalWeight: round4(sum((l) => l.totalWeight)),
    stoneWeight: round4(sum((l) => l.stoneWeight)),
    goldWeight: round4(sum(goldOf)),
    cost: exact6(sum(capitalOf)),
    sell: sum((l) => l.sellPrice ?? 0),
  };
}

let seq = 0;
export const newKey = () => `l${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Dòng trống; giữ nhóm, tuổi vàng, đơn vị và tiền công của dòng trước để nhập nhanh món kế tiếp. */
export function blankLine(keep: Partial<LineDraft> = {}): LineDraft {
  return {
    key: newKey(),
    groupId: keep.groupId ?? "",
    goldTypeId: keep.goldTypeId ?? "",
    unitId: keep.unitId ?? "",
    code: "",
    subCode: null,
    barcode: "",
    name: "",
    vatName: null,
    totalWeight: 0,
    stoneWeight: 0,
    laborFee: keep.laborFee ?? 0,
    stoneFee: 0,
    sellPrice: null,
    purchasePrice: 0,
    costLaborFee: keep.costLaborFee ?? 0,
    costStoneFee: 0,
    note: null,
  };
}

/** Món hàng của một phiếu đã lưu → dòng để hiện lại (chỉ xem). */
export function lineOf(p: Product): LineDraft {
  return {
    key: p.id,
    groupId: p.groupId,
    goldTypeId: p.goldTypeId,
    unitId: p.unitId,
    code: p.code,
    subCode: p.subCode,
    barcode: p.barcode,
    name: p.name,
    vatName: p.vatName,
    totalWeight: p.totalWeight,
    stoneWeight: p.stoneWeight,
    laborFee: p.laborFee,
    stoneFee: p.stoneFee,
    sellPrice: p.sellPrice,
    purchasePrice: p.purchasePrice,
    costLaborFee: p.costLaborFee,
    costStoneFee: p.costStoneFee,
    note: p.note,
  };
}

/** Hôm nay theo giờ máy, dạng yyyy-MM-dd. */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
