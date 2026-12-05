import { ArrowLeft, KeyRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TranslationKeys } from "../../../libs/i18n";
import { rise } from "../lib/rise";

/** "Forgot password": passwords are reset by an administrator, so this only explains the steps. */
export default function ForgotPanel({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const steps: TranslationKeys[] = ["auth.forgot.step1", "auth.forgot.step2", "auth.forgot.step3"];

  return (
    <div>
      <span {...rise(0, 0)} className="animate-login-rise flex size-14 items-center justify-center rounded-full bg-paper ring-1 ring-gold ring-offset-4 ring-offset-ivory">
        <KeyRound size={24} className="text-gold-deep" />
      </span>
      <h1 {...rise(1, 0)} className="animate-login-rise mt-7 text-[26px] leading-tight font-semibold tracking-tight text-ink">
        {t("auth.forgot.title")}
      </h1>
      <p {...rise(2, 0)} className="animate-login-rise mt-2 text-sm leading-relaxed text-stone-600">
        {t("auth.forgot.body")}
      </p>

      <ol className="mt-6 space-y-3">
        {steps.map((key, i) => (
          <li key={key} {...rise(3 + i, 0)} className="animate-login-rise flex items-start gap-3 text-sm text-ink">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-gold text-xs font-semibold text-gold-deep">
              {i + 1}
            </span>
            <span className="pt-0.5">{t(key)}</span>
          </li>
        ))}
      </ol>

      <button
        {...rise(6, 0)}
        type="button"
        autoFocus
        onClick={onBack}
        className="animate-login-rise group mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-ink text-[15px] font-semibold text-ink outline-none transition hover:bg-ink hover:text-paper focus-visible:ring-4 focus-visible:ring-gold/40"
      >
        <ArrowLeft size={18} className="transition-transform group-hover:-translate-x-1" />
        {t("auth.forgot.back")}
      </button>
    </div>
  );
}
