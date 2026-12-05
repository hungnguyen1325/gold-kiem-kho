/**
 * Mã QR chuyển khoản theo chuẩn VietQR (NAPAS 247, EMVCo): mọi app ngân hàng Việt Nam quét được,
 * tự điền số tài khoản, số tiền và nội dung. Tạo ngay trên máy, không cần mạng.
 */

export interface VietQrBank {
  /** Mã BIN 6 số của ngân hàng (NAPAS). */
  bin: string;
  /** Tên ngắn hiển thị. */
  name: string;
}

/** Các ngân hàng thường dùng (BIN theo danh sách VietQR / NAPAS). */
export const VIETQR_BANKS: VietQrBank[] = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970422", name: "MB" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970443", name: "SHB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970441", name: "VIB" },
  { bin: "970440", name: "SeABank" },
  { bin: "970448", name: "OCB" },
  { bin: "970426", name: "MSB" },
  { bin: "970431", name: "Eximbank" },
  { bin: "970449", name: "LPBank" },
  { bin: "970428", name: "Nam A Bank" },
  { bin: "970409", name: "Bac A Bank" },
  { bin: "970425", name: "ABBANK" },
  { bin: "970427", name: "VietABank" },
  { bin: "970412", name: "PVcomBank" },
  { bin: "970452", name: "KienlongBank" },
  { bin: "970419", name: "NCB" },
  { bin: "970454", name: "BVBank" },
  { bin: "970438", name: "BaoViet Bank" },
  { bin: "970430", name: "PGBank" },
  { bin: "970400", name: "Saigonbank" },
  { bin: "970424", name: "Shinhan Bank" },
];

export const bankByBin = (bin: string | null | undefined) => VIETQR_BANKS.find((b) => b.bin === bin) ?? null;

/** Một trường EMV: mã 2 số + độ dài 2 số + giá trị. */
const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE (đa thức 0x1021, khởi tạo 0xFFFF), 4 ký tự hex in hoa. */
function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Nội dung chuyển khoản (mã giao dịch = số hóa đơn bán, vd. HD26120001): bỏ dấu, chỉ giữ chữ, số, `-` và khoảng trắng,
 * tối đa 25 ký tự (app ngân hàng hay cắt hoặc từ chối ký tự lạ).
 */
export function transferNote(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, (c) => (c === "đ" ? "d" : "D"))
    .replace(/[^A-Za-z0-9 -]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 25);
}

/**
 * Chuỗi dữ liệu của mã VietQR. Có `amount` thì là mã động (khách không sửa số tiền);
 * không có thì là mã tĩnh (khách tự nhập).
 */
export function vietQrPayload({ bin, account, amount, note }: { bin: string; account: string; amount?: number; note?: string }): string {
  const beneficiary = field("00", bin) + field("01", account.replace(/\s/g, ""));
  const merchant = field("00", "A000000727") + field("01", beneficiary) + field("02", "QRIBFTTA");
  const amountText = amount && amount > 0 ? String(Math.round(amount)) : "";
  const noteText = note ? transferNote(note) : "";
  const body =
    field("00", "01") +
    field("01", amountText ? "12" : "11") +
    field("38", merchant) +
    field("53", "704") +
    (amountText ? field("54", amountText) : "") +
    field("58", "VN") +
    (noteText ? field("62", field("08", noteText)) : "") +
    "6304";
  return body + crc16(body);
}
