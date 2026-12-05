import { useState } from "react";
import type { PaymentKind, PaymentMethod } from "../lib/types";
import { selectBase } from "../../sales/components/ui";

export const usablePaymentAccount = (m: PaymentMethod) => m.active && (m.kind === "CASH" || !!(m.bankName?.trim() && m.accountNumber?.trim()));

export default function PaymentAccountSelect({ methods, value, onChange, disabled }: {
  methods: PaymentMethod[]; value: string; onChange: (id: string) => void; disabled?: boolean;
}) {
  const selected = methods.find(m => m.id === value);
  const [kind, setKind] = useState<PaymentKind>(selected?.kind ?? "CASH");
  const accounts = methods.filter(m => m.kind === kind && usablePaymentAccount(m));
  return <div className="grid gap-2">
    <select aria-label="Hình thức thanh toán" className={selectBase} disabled={disabled} value={kind} onChange={e => {
      const next = e.target.value as PaymentKind; setKind(next);
      onChange(methods.find(m => m.kind === next && usablePaymentAccount(m))?.id ?? "");
    }}><option value="CASH">Tiền mặt</option><option value="BANK">Chuyển khoản</option></select>
    {kind === "BANK" && <select aria-label="Tài khoản ngân hàng" className={selectBase} disabled={disabled} value={accounts.some(m => m.id === value) ? value : ""} onChange={e => onChange(e.target.value)}>
      {!accounts.some(m => m.id === value) && <option value="">{accounts.length ? "Chọn tài khoản ngân hàng" : "Chưa khai báo tài khoản ngân hàng"}</option>}
      {accounts.map(m => <option key={m.id} value={m.id}>{m.bankName} · {m.accountNumber}{m.accountHolder ? ` · ${m.accountHolder}` : ""}</option>)}
    </select>}
    {kind === "CASH" && accounts.length > 1 && <select aria-label="Quỹ tiền mặt" className={selectBase} disabled={disabled} value={value} onChange={e => onChange(e.target.value)}>{accounts.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
  </div>;
}
