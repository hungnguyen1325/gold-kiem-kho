import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { useTranslation } from "react-i18next";
import { fmtMoney } from "../../sales/lib/format";
import { bankByBin, transferNote, vietQrPayload } from "../lib/vietqr";
import type { PaymentMethod } from "../lib/types";

/**
 * Mã QR chuyển khoản (VietQR) vào một tài khoản ngân hàng, kèm thông tin để khách đối chiếu.
 * `amount` / `note` bỏ trống: mã tĩnh (khách tự nhập số tiền). Tài khoản chưa có mã ngân hàng (BIN): báo cần cấu hình.
 */
type QrAccount = Pick<PaymentMethod, "bankBin" | "bankName" | "accountNumber" | "accountHolder">;

export default function VietQrCode({ method, amount, note, size = 200 }: { method: QrAccount; amount?: number; note?: string; size?: number }) {
  const { t } = useTranslation();
  const bin = method.bankBin;
  const account = method.accountNumber?.trim() ?? "";
  const payload = bin && account ? vietQrPayload({ bin, account, amount, note }) : null;
  const [svg, setSvg] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) return setSvg(null);
    let alive = true;
    // Mức sửa lỗi M + lề 2 ô: quét tốt trên màn hình và giấy in nhiệt.
    void QRCode.toString(payload, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#13294B", light: "#FFFFFF" } }).then((s) => {
      if (alive) setSvg(s);
    });
    return () => {
      alive = false;
    };
  }, [payload]);

  if (!payload) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <QrCode size={20} className="shrink-0" />
        {t("qr.needBank")}
      </div>
    );
  }

  const bank = bankByBin(bin)?.name ?? method.bankName ?? "";
  return (
    <div className="flex items-center gap-4 rounded-lg border border-line bg-white p-3">
      <div
        role="img"
        aria-label={t("qr.label")}
        className="shrink-0 [&>svg]:block [&>svg]:size-full"
        style={{ width: size, height: size }}
        // SVG do thư viện qrcode tạo từ chuỗi số, không chứa nội dung người dùng dạng HTML.
        dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
      />
      <dl className="min-w-0 flex-1 space-y-1.5 text-sm">
        <Row label={t("qr.bank")} value={bank} />
        <Row label={t("qr.account")} value={account} mono />
        {method.accountHolder && <Row label={t("qr.holder")} value={method.accountHolder} />}
        {amount && amount > 0 ? <Row label={t("qr.amount")} value={`${fmtMoney(amount)} đ`} strong /> : <Row label={t("qr.amount")} value={t("qr.anyAmount")} />}
        {note && <Row label={t("qr.note")} value={transferNote(note)} mono />}
      </dl>
    </div>
  );
}

function Row({ label, value, mono, strong }: { label: string; value: string; mono?: boolean; strong?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] font-medium tracking-[0.08em] text-stone-500 uppercase">{label}</dt>
      <dd className={`truncate text-ink ${mono ? "tabular-nums tracking-wide" : ""} ${strong ? "text-lg font-bold text-gold-deep" : "font-medium"}`} title={value}>
        {value}
      </dd>
    </div>
  );
}
