import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { changeLanguage, getLanguage, LANGUAGE_CODES, LANGUAGES, type LanguageCode } from "../../libs/i18n";

export default function LanguageSwitcher() {
  const { t } = useTranslation(); // re-renders on language change

  return (
    <label className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-ink/75 hover:bg-ink/[0.07] hover:text-ink">
      <Languages size={15} aria-hidden />
      <span className="sr-only">{t("common.language")}</span>
      <select
        className="cursor-pointer bg-transparent outline-none"
        value={getLanguage()}
        onChange={(e) => void changeLanguage(e.target.value as LanguageCode)}
      >
        {LANGUAGE_CODES.map((code) => (
          <option key={code} value={code}>
            {LANGUAGES[code].label}
          </option>
        ))}
      </select>
    </label>
  );
}
