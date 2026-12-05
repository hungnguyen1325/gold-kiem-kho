import { setPriceBoard } from "../../sales/lib/prices";
import type { GoldType as BoardType } from "../../sales/lib/types";
import { goldTypesApi } from "../actions/goldTypes";
import type { GoldType } from "./types";

/**
 * Đưa giá lẻ đang áp dụng sang bảng giá của màn Bán hàng. Màn Bán hàng tra tuổi vàng theo mã viết thường
 * ("9999", "18k"…), nên id = mã viết thường. Chưa khai báo tuổi vàng nào thì giữ bảng mặc định.
 */
export function feedPriceBoard(types: GoldType[]) {
  const board: BoardType[] = types
    .filter((g) => g.active)
    .map((g) => ({ id: g.code.toLowerCase(), label: g.code, purity: g.purity, buy: g.price?.retailBuyPrice ?? 0, sell: g.price?.retailSellPrice ?? 0 }));
  if (board.length) setPriceBoard(board);
}

/** Tải bảng giá từ server cho màn Bán hàng; lỗi thì bỏ qua (giữ bảng đang có). */
export async function refreshPriceBoard() {
  try {
    feedPriceBoard(await goldTypesApi.list());
  } catch {
    // Không có mạng / chưa đăng nhập: giữ bảng giá cũ.
  }
}
