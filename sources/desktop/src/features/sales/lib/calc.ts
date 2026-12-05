import type { Invoice, InvoiceLine } from "./types";

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Pure gold weight: total minus stones. */
export const goldWeight = (l: InvoiceLine) => round3(Math.max(0, l.weight - l.stoneWeight));

/** Line amount (always ≥ 0; buy lines are subtracted in the totals). */
export function lineAmount(l: InvoiceLine): number {
  const gold = Math.round(goldWeight(l) * l.price);
  return l.kind === "sell" ? gold + l.labor + l.stoneFee : gold;
}

export interface Totals {
  qty: number;
  weight: number;
  stoneWeight: number;
  goldWeight: number;
  labor: number;
  stoneFee: number;
  /** Goods sold. */
  sell: number;
  /** Gold bought in. */
  buy: number;
  discount: number;
  wastage: number;
  /** > 0: the customer pays. < 0: the shop pays the customer. */
  net: number;
  transfer: number;
  cash: number;
}

export function computeTotals(inv: Invoice): Totals {
  const t = { qty: 0, weight: 0, stoneWeight: 0, goldWeight: 0, labor: 0, stoneFee: 0, sell: 0, buy: 0 };
  for (const l of inv.lines) {
    t.qty += l.qty;
    t.weight += l.weight;
    t.stoneWeight += l.stoneWeight;
    t.goldWeight += goldWeight(l);
    t.labor += l.labor;
    t.stoneFee += l.stoneFee;
    if (l.kind === "buy") t.buy += lineAmount(l);
    else t.sell += lineAmount(l);
  }


  const rawDiscount = inv.discountUnit === "percent" ? Math.round((t.sell * Math.min(inv.discount, 100)) / 100) : inv.discount;
  const discount = Math.min(rawDiscount, t.sell);
  const wastage = Math.min(inv.wastage, t.buy);
  const net = t.sell - discount - (t.buy - wastage);
  const transfer = Math.min(inv.transfer, Math.abs(net));

  return {
    ...t,
    weight: round3(t.weight),
    stoneWeight: round3(t.stoneWeight),
    goldWeight: round3(t.goldWeight),
    discount,
    wastage,
    net,
    transfer,
    cash: Math.abs(net) - transfer,
  };
}
