import { useSyncExternalStore } from "react";
import { GOLD_TYPES } from "./reference";
import type { GoldType, InvoiceLine } from "./types";

/**
 * Today's gold price board. It starts from the reference gold types with no prices yet
 * (later: the "Bảng giá" module / backend); the sales screen only reads it.
 * Kept outside React so the reducer can price new lines and every screen sees the same board.
 */
export interface PriceBoardState {
  types: GoldType[];
}

let state: PriceBoardState = { types: GOLD_TYPES };
const listeners = new Set<() => void>();

export const getPriceBoard = () => state;

/** For the price feed (Bảng giá module / backend) once it exists. */
export function setPriceBoard(types: GoldType[]) {
  state = { types };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Re-renders when the board changes. */
export const usePriceBoard = () => useSyncExternalStore(subscribe, getPriceBoard);

export const getGoldType = (id: string, types = state.types) => types.find((g) => g.id === id) ?? types[0];

/** The board price a line should have: sell price for sold lines, buy price for bought ones. */
export const boardPrice = (l: InvoiceLine, types = state.types) => {
  const g = getGoldType(l.goldType, types);
  return l.kind === "sell" ? g.sell : g.buy;
};
