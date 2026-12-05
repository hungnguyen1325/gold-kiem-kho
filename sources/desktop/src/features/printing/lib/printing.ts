import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Supplier } from "../../partners/lib/types";
import type { GoldType } from "../../priceList/lib/types";
import type { Product } from "../../products/lib/types";

/** Kết quả đọc thư mục mẫu tem từ Rust (`inspect_printing`). */
export interface PrintEnvironment {
  bartender: string;
  directory: string;
  templates: string[];
  /** Mẫu in nhiều nhất; rỗng khi thư mục chưa có file .btw. */
  template: string;
}

/** Kết quả một lần in (`print_labels`). */
export interface PrintResult {
  template: string;
  csvPath: string;
}

/** Dữ liệu tra cứu để điền tem: nhà cung cấp và tuổi vàng của từng món. */
export interface TagContext {
  suppliers: Supplier[];
  goldTypes: GoldType[];
}

/** Đang chạy trong app desktop (Tauri) hay chỉ là trình duyệt. */
export const isDesktop = () => isTauri();

/**
 * Các cột CSV đúng như mẫu `template/tem/tem.btw` (lấy từ ứng dụng intem_sad).
 * Thứ tự cột không được đổi nếu không sửa mẫu tem.
 */
const TAG_HEADERS =
  "MA_SP,QR_LINK,TEN_SP,NCC,DCNCC,DIA_CHI_NCC,TCCS_NCC,MA_NCC,TUOI_VANG,KY_HIEU,TL_TONG,TL_DA,TL_VANG,TL_TONG_GAM,TL_DA_GAM,TL_VANG_GAM,TIEN_CONG,TIEN_DA,TONG_CONG_DA,GIA_BAN,NGAY_IN";

const moneyFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const money = (value: number) => moneyFormatter.format(Math.round(value));
const cell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
const weight = (value: number) => String(Math.round(value * 100000) / 100000);

/** Chỉ → gam, làm tròn 2 số lẻ (1 chỉ = 3,75 g), giống intem_sad. */
export const toGram = (value: number) =>
  Math.floor((Math.round(value * 100000) * 375 + 50000) / 100000) / 100;

/**
 * CSV cho BarTender: BOM UTF-8 + tiêu đề + mỗi món một dòng.
 * Giá bán trống thì tính theo giá bán lẻ tuổi vàng + công + đá.
 */
export function buildTagCsv(items: Product[], context: TagContext, date = new Date()): string {
  const dateText = `${date.toLocaleDateString("en-GB")} ${date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
  const rows = items.map((product) => {
    const supplier = product.supplierId
      ? context.suppliers.find((s) => s.id === product.supplierId)
      : undefined;
    const goldType = context.goldTypes.find((g) => g.id === product.goldTypeId);
    const sellPrice =
      product.sellPrice ??
      Math.round(
        product.goldWeight * (goldType?.price?.retailSellPrice ?? 0) +
          product.laborFee +
          product.stoneFee,
      );
    return [
      product.code,
      product.barcode || product.code,
      product.name,
      supplier?.name ?? "",
      supplier?.address ?? "",
      supplier?.address ?? "",
      "",
      supplier?.code ?? "",
      goldType?.name ?? "",
      "",
      weight(product.totalWeight),
      weight(product.stoneWeight),
      weight(product.goldWeight),
      toGram(product.totalWeight).toFixed(2),
      toGram(product.stoneWeight).toFixed(2),
      toGram(product.goldWeight).toFixed(2),
      money(product.laborFee),
      money(product.stoneFee),
      money(product.laborFee + product.stoneFee),
      money(sellPrice),
      dateText,
    ]
      .map(cell)
      .join(",");
  });
  return `\uFEFF${TAG_HEADERS}\r\n${rows.join("\r\n")}\r\n`;
}

/** Đọc danh sách mẫu .btw và mẫu được dùng nhiều nhất. */
export function inspectPrinting(directory = "", bartender = ""): Promise<PrintEnvironment> {
  return invoke<PrintEnvironment>("inspect_printing", { directory, bartender });
}

/**
 * Ghi CSV (data.csv cạnh mẫu tem) rồi gọi BarTender in bằng mẫu đã chọn.
 * `receiptNo` chỉ dùng cho tên file dự phòng khi thư mục mẫu không ghi được.
 */
export function sendPrint(
  environment: PrintEnvironment,
  items: Product[],
  context: TagContext,
  receiptNo?: string,
): Promise<PrintResult> {
  return invoke<PrintResult>("print_labels", {
    directory: environment.directory,
    bartender: environment.bartender,
    template: environment.template,
    csv: buildTagCsv(items, context),
    receiptNo: receiptNo ?? null,
  });
}
