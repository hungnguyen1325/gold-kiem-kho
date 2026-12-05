/**
 * Reads the QR code printed on a Vietnamese chip ID card (CCCD). A QR scanner types it like a keyboard:
 *
 *   <số CCCD>|<số CMND cũ, có thể trống>|<họ tên>|<ddmmyyyy>|<giới tính>|<địa chỉ>|<ddmmyyyy>
 *   CCCD number | old CMND (may be empty) | full name | birth ddmmyyyy | sex | address | issued ddmmyyyy
 */
export interface IdCardQr {
  idCard: string;
  name: string;
  birthDate: string;
  sex: string;
  address: string;
  issuedDate: string;
}

/** ddmmyyyy → yyyy-mm-dd ("" when it is not a date). */
const toIso = (s = "") => (/^\d{8}$/.test(s) ? `${s.slice(4)}-${s.slice(2, 4)}-${s.slice(0, 2)}` : "");

export function parseIdCardQr(text: string): IdCardQr | null {
  const p = text.trim().split("|").map((x) => x.trim());
  if (p.length < 6 || !/^\d{12}$/.test(p[0]) || !p[2]) return null;
  return { idCard: p[0], name: p[2], birthDate: toIso(p[3]), sex: p[4] ?? "", address: p[5] ?? "", issuedDate: toIso(p[6]) };
}
