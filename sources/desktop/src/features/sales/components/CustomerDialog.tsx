import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Camera, CircleAlert, IdCard, ImageUp, QrCode, RefreshCw, UserRoundPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { findCustomer } from "../lib/reference";
import { parseIdCardQr } from "../lib/idCardQr";
import type { Customer } from "../lib/types";
import { Field, inputBase } from "./ui";

interface CustomerDialogProps {
  /** The phone / ID number typed in the lookup box that found no one: pre-fills the form. */
  lookup: string;
  onClose: () => void;
  onSave: (c: Customer) => void;
  /** The phone or ID number belongs to a customer already on file. */
  onUseExisting: (c: Customer) => void;
}

type Form = Required<Omit<Customer, "id" | "purchasesToday" | "lastPurchase">>;
const EMPTY: Form = {
  code: "",
  name: "",
  phone: "",
  idCard: "",
  birthDate: "",
  idIssuedDate: "",
  address: "",
  email: "",
  taxCode: "",
  idFront: "",
  idBack: "",
  note: "",
};

const digits = (s: string) => s.replace(/\D/g, "");

/**
 * "Thêm khách hàng" (F9 / the + button). Same fields as the legacy partner form, laid out as:
 * a QR strip on top (scan the chip ID card → name, ID, birth date, address, issue date are filled),
 * the details on the left, the ID card photos (file or camera) on the right.
 */
export default function CustomerDialog({ lookup, onClose, onSave, onUseExisting }: CustomerDialogProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const looked = digits(lookup);
  const [f, setF] = useState<Form>(() => ({ ...EMPTY, ...(looked.length === 12 ? { idCard: looked } : { phone: looked, code: looked }) }));
  /** "Mã khách" follows the phone until the cashier types a code of their own. */
  const [codeTouched, setCodeTouched] = useState(false);
  const [qr, setQr] = useState("");
  const [qrState, setQrState] = useState<"idle" | "ok" | "bad">("idle");
  const [filled, setFilled] = useState<Set<keyof Form>>(new Set());
  const [submitted, setSubmitted] = useState(false);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v, ...(k === "phone" && !codeTouched ? { code: digits(String(v)) } : {}) }));
    setFilled((s) => (s.has(k) ? new Set([...s].filter((x) => x !== k)) : s));
  };

  const errors = {
    name: !f.name.trim(),
    phone: digits(f.phone).length < 9 || digits(f.phone).length > 11,
    idCard: f.idCard !== "" && !/^\d{12}$/.test(f.idCard),
    email: f.email !== "" && !/^\S+@\S+\.\S+$/.test(f.email),
  };
  const hasError = Object.values(errors).some(Boolean);
  const existing = findCustomer(f.phone) ?? (f.idCard.length === 12 ? findCustomer(f.idCard) : undefined);

  const applyQr = (text: string) => {
    const r = parseIdCardQr(text);
    if (!r) {
      setQrState("bad");
      return;
    }
    setF((x) => ({
      ...x,
      idCard: r.idCard,
      name: r.name,
      birthDate: r.birthDate || x.birthDate,
      address: r.address || x.address,
      idIssuedDate: r.issuedDate || x.idIssuedDate,
    }));
    setFilled(new Set<keyof Form>(["idCard", "name", "birthDate", "address", "idIssuedDate"]));
    setQrState("ok");
    setQr("");
  };

  const submit = () => {
    setSubmitted(true);
    if (hasError || existing) return;
    const code = f.code.trim() || digits(f.phone);
    const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]).filter(([, v]) => v !== ""));
    onSave({ ...(clean as Partial<Form>), id: `new-${Date.now()}`, code, name: f.name.trim(), phone: f.phone.trim(), purchasesToday: 0 });
  };

  // Escape closes. (Enter in a field submits the form natively; the QR box keeps Enter for the scanner.)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const hl = (k: keyof Form) => (filled.has(k) ? "border-emerald-300! bg-emerald-50!" : "");
  const err = (bad: boolean) => (submitted && bad ? "border-red-400! bg-red-50! focus:ring-red-200!" : "");

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="animate-popover-in flex max-h-full w-[min(900px,100%)] flex-col overflow-hidden rounded-xl border border-line bg-paper shadow-[0_30px_80px_-24px_rgb(19_41_75/0.6)]"
      >
        {/* header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-ink text-gold">
            <UserRoundPlus size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-semibold text-ink">
              {t("sales.cust.title")}
            </h2>
            <p className="text-xs text-stone-500">{t("sales.cust.subtitle")}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t("sales.customer.cancel")} className="rounded-md p-1.5 text-stone-400 hover:bg-ivory hover:text-ink">
            <X size={18} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_250px] gap-5 overflow-y-auto px-5 py-4">
          <div className="flex min-w-0 flex-col gap-3">
            {/* QR strip */}
            <div
              className={`flex items-center gap-3 rounded-lg border-2 border-dashed px-3 py-2 transition-colors ${
                qrState === "ok" ? "border-emerald-300 bg-emerald-50/60" : qrState === "bad" ? "border-red-300 bg-red-50/50" : "border-gold/50 bg-gold/5"
              }`}
            >
              <QrCode size={26} className={qrState === "ok" ? "text-emerald-600" : "text-gold-deep"} />
              <div className="min-w-0 flex-1">
                <label htmlFor={`${titleId}-qr`} className="text-[11px] font-semibold tracking-[0.08em] text-stone-500 uppercase">
                  {t("sales.cust.qr")}
                </label>
                <input
                  id={`${titleId}-qr`}
                  autoFocus
                  value={qr}
                  onChange={(e) => {
                    setQr(e.target.value);
                    setQrState("idle");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault(); // a scanner ends with Enter: read the code, do not submit
                      if (qr.trim()) applyQr(qr);
                    }
                  }}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t("sales.cust.qr.placeholder")}
                  className="h-7 w-full bg-transparent text-sm text-ink outline-none placeholder:text-stone-400"
                />
              </div>
              <p className={`shrink-0 text-xs font-medium ${qrState === "ok" ? "text-emerald-700" : qrState === "bad" ? "text-red-600" : "text-stone-400"}`}>
                {qrState === "ok" ? t("sales.cust.qr.ok") : qrState === "bad" ? t("sales.cust.qr.bad") : null}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
              <Field label={`${t("sales.customer.phone")} *`} htmlFor={`${titleId}-phone`}>
                <input
                  id={`${titleId}-phone`}
                  inputMode="tel"
                  value={f.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  className={`${inputBase} tabular-nums ${err(errors.phone)}`}
                />
              </Field>
              <Field label={t("sales.cust.code")} htmlFor={`${titleId}-code`}>
                <input
                  id={`${titleId}-code`}
                  value={f.code}
                  onChange={(e) => {
                    setCodeTouched(true);
                    set("code", e.target.value);
                  }}
                  placeholder={t("sales.cust.code.hint")}
                  className={`${inputBase} tabular-nums`}
                />
              </Field>

              <Field label={`${t("sales.customer.name")} *`} htmlFor={`${titleId}-name`} className="col-span-2">
                <input id={`${titleId}-name`} value={f.name} onChange={(e) => set("name", e.target.value)} className={`${inputBase} font-medium ${hl("name")} ${err(errors.name)}`} />
              </Field>

              <Field label={t("sales.customer.idCard")} htmlFor={`${titleId}-id`}>
                <input
                  id={`${titleId}-id`}
                  inputMode="numeric"
                  maxLength={12}
                  value={f.idCard}
                  onChange={(e) => set("idCard", digits(e.target.value))}
                  className={`${inputBase} tabular-nums ${hl("idCard")} ${err(errors.idCard)}`}
                />
              </Field>
              <Field label={t("sales.cust.issued")} htmlFor={`${titleId}-issued`}>
                <input id={`${titleId}-issued`} type="date" value={f.idIssuedDate} onChange={(e) => set("idIssuedDate", e.target.value)} className={`${inputBase} ${hl("idIssuedDate")}`} />
              </Field>

              <Field label={t("sales.cust.birth")} htmlFor={`${titleId}-birth`}>
                <input id={`${titleId}-birth`} type="date" value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} className={`${inputBase} ${hl("birthDate")}`} />
              </Field>
              <Field label={t("sales.cust.tax")} htmlFor={`${titleId}-tax`}>
                <input id={`${titleId}-tax`} inputMode="numeric" value={f.taxCode} onChange={(e) => set("taxCode", e.target.value)} className={`${inputBase} tabular-nums`} />
              </Field>

              <Field label={t("sales.cust.address")} htmlFor={`${titleId}-addr`} className="col-span-2">
                <input id={`${titleId}-addr`} value={f.address} onChange={(e) => set("address", e.target.value)} className={`${inputBase} ${hl("address")}`} />
              </Field>
              <Field label={t("sales.cust.email")} htmlFor={`${titleId}-email`} className="col-span-2">
                <input id={`${titleId}-email`} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} className={`${inputBase} ${err(errors.email)}`} />
              </Field>
              <Field label={t("sales.note")} htmlFor={`${titleId}-note`} className="col-span-2">
                <textarea
                  id={`${titleId}-note`}
                  rows={2}
                  value={f.note}
                  onChange={(e) => set("note", e.target.value)}
                  className={`${inputBase} h-auto resize-none py-1.5`}
                />
              </Field>
            </div>
          </div>

          {/* ID card photos */}
          <div className="flex flex-col gap-3">
            <IdPhoto label={t("sales.cust.front")} value={f.idFront} onChange={(v) => set("idFront", v)} />
            <IdPhoto label={t("sales.cust.back")} value={f.idBack} onChange={(v) => set("idBack", v)} />
          </div>
        </div>

        {/* footer */}
        <div className="flex shrink-0 items-center gap-3 border-t border-line bg-ivory/50 px-5 py-3">
          <div className="min-w-0 flex-1 text-xs">
            {existing ? (
              <p className="flex items-center gap-2 text-amber-800">
                <CircleAlert size={15} className="shrink-0" />
                <span className="truncate">{t("sales.cust.exists", { name: existing.name })}</span>
                <button type="button" onClick={() => onUseExisting(existing)} className="shrink-0 font-semibold text-ink underline underline-offset-2">
                  {t("sales.cust.useExisting")}
                </button>
              </p>
            ) : submitted && hasError ? (
              <p className="flex items-center gap-2 text-red-600">
                <CircleAlert size={15} /> {t("sales.cust.fix")}
              </p>
            ) : (
              <p className="text-stone-500">{t("sales.cust.required")}</p>
            )}
          </div>
          <button type="button" onClick={onClose} className="flex h-9 items-center gap-1.5 rounded-md px-3.5 text-sm text-stone-600 hover:bg-white">
            {t("sales.action.cancel")}
          </button>
          <button
            type="submit"
            className="flex h-9 items-center gap-2 rounded-md bg-gold px-4 text-sm font-bold text-ink shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] hover:bg-[#ecbd5a] active:translate-y-px"
          >
            {t("sales.cust.save")}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

/** One side of the ID card: pick a file or take a photo with the camera. */
function IdPhoto({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [camError, setCamError] = useState(false);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play();
    }
    return () => stream?.getTracks().forEach((tr) => tr.stop());
  }, [stream]);

  const openCamera = async () => {
    setCamError(false);
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } } }));
    } catch {
      setCamError(true);
    }
  };

  const shoot = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    onChange(c.toDataURL("image/jpeg", 0.85));
    setStream(null);
  };

  const pickFile = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => onChange(String(r.result));
    r.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-1">
      <p className="text-[11px] font-medium tracking-[0.08em] text-stone-500 uppercase">{label}</p>
      <div className="relative aspect-[1.58] overflow-hidden rounded-lg border border-line bg-ivory/60">
        {stream ? (
          <>
            <video ref={videoRef} muted playsInline className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 bg-gradient-to-t from-ink/70 to-transparent p-2">
              <PhotoBtn onClick={() => setStream(null)}>{t("sales.customer.cancel")}</PhotoBtn>
              <PhotoBtn onClick={shoot} primary>
                <Camera size={14} /> {t("sales.cust.shoot")}
              </PhotoBtn>
            </div>
          </>
        ) : value ? (
          <>
            <img src={value} alt={label} className="size-full object-cover" />
            <div className="absolute top-1.5 right-1.5 flex gap-1">
              <button type="button" onClick={() => fileRef.current?.click()} title={t("sales.cust.replace")} className="rounded-md bg-paper/90 p-1 text-ink shadow hover:bg-white">
                <RefreshCw size={14} />
              </button>
              <button type="button" onClick={() => onChange("")} title={t("sales.cust.removePhoto")} className="rounded-md bg-paper/90 p-1 text-red-600 shadow hover:bg-white">
                <X size={14} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 border-2 border-dashed border-line/80 p-2 text-center">
            <IdCard size={30} strokeWidth={1.4} className="text-stone-300" />
            {camError && <p className="text-[11px] text-red-600">{t("sales.cust.camError")}</p>}
            <div className="flex gap-1.5">
              <PhotoBtn onClick={() => fileRef.current?.click()}>
                <ImageUp size={14} /> {t("sales.cust.pick")}
              </PhotoBtn>
              <PhotoBtn onClick={openCamera}>
                <Camera size={14} /> {t("sales.cust.camera")}
              </PhotoBtn>
            </div>
          </div>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
      </div>
    </div>
  );
}

function PhotoBtn({ onClick, primary, children }: { onClick: () => void; primary?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-semibold shadow-sm transition-colors ${
        primary ? "bg-gold text-ink hover:bg-[#ecbd5a]" : "border border-line bg-white text-ink hover:border-gold"
      }`}
    >
      {children}
    </button>
  );
}
