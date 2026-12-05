import { useState, type KeyboardEvent, type RefObject } from "react";
import { CornerDownLeft, LoaderCircle, ScanBarcode } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ScanBarProps {
  inputRef: RefObject<HTMLInputElement | null>;
  /** Looks the code up and adds the piece; false = not added (not found / not in stock), the code stays selected. */
  onScan: (code: string) => Promise<boolean>;
}

/**
 * Barcode entry: a scanner types the tag code and presses Enter (or the cashier types the code).
 * Exact code only: no search-as-you-type, so a wrong piece can never be picked from a list.
 */
export default function ScanBar({ inputRef, onScan }: ScanBarProps) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const onKeyDown = async (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const value = code.trim();
      if (!value || busy) return;
      const input = e.currentTarget;
      setBusy(true);
      const added = await onScan(value).finally(() => setBusy(false));
      if (added) setCode("");
      else requestAnimationFrame(() => input.select()); // the next scan replaces the wrong code
    } else if (e.key === "Escape") {
      setCode("");
    }
  };

  return (
    <div className="shrink-0 border-b border-line p-2.5">
      <div className="flex h-11 items-center gap-2.5 rounded-md border-2 border-gold/50 bg-white px-3 transition-colors focus-within:border-gold focus-within:ring-4 focus-within:ring-gold/20 has-[input:disabled]:border-line has-[input:disabled]:bg-ivory/70 has-[input:disabled]:opacity-70">
        {busy ? <LoaderCircle size={22} className="animate-spin text-gold-deep" /> : <ScanBarcode size={22} className="text-gold-deep" />}
        <input
          ref={inputRef}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={onKeyDown}
          autoComplete="off"
          spellCheck={false}
          aria-label={t("sales.scan.placeholder")}
          placeholder={t("sales.scan.placeholder")}
          className="h-full min-w-0 flex-1 bg-transparent text-base font-semibold tracking-wide text-ink uppercase tabular-nums outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-stone-400 placeholder:normal-case"
        />
        <span className="flex items-center gap-1 text-xs text-stone-400">
          <CornerDownLeft size={13} /> {t("sales.scan.hint")}
        </span>
      </div>
    </div>
  );
}
