import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { DEFAULT_NS, FALLBACK_LANGUAGE, LANGUAGE_CODES, resources, type LanguageCode } from "./languages";

export const changeLanguage = (code: LanguageCode) => i18n.changeLanguage(code);

/** Current language, narrowed to one we support. */
export const getLanguage = (): LanguageCode =>
  (i18n.resolvedLanguage as LanguageCode | undefined) ?? FALLBACK_LANGUAGE;

// Keep <html lang> in sync so the webview does not offer to translate the page
// and screen readers pronounce the UI correctly.
i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
});

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS: DEFAULT_NS,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: LANGUAGE_CODES,
    nonExplicitSupportedLngs: true,
    load: "languageOnly",
    // Keys are flat ("feature.key"), not nested objects
    keySeparator: false,
    nsSeparator: false,
    returnEmptyString: false,
    interpolation: {
      escapeValue: false, // React already escapes
    },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "lang",
      caches: ["localStorage"],
    },
  });

export default i18n;
