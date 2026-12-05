import en from "./locales/en.json";
import vi from "./locales/vi.json";

/** `en.json` is the source of truth: every key must exist there first. */
export type TranslationKeys = keyof typeof en;

/** Other languages may miss keys (they fall back to `en`), but must not invent new ones. */
export type TranslationResource = Partial<Record<TranslationKeys, string>>;

export type LanguageCode = "en" | "vi";

export const LANGUAGES: Record<LanguageCode, { label: string }> = {
  en: { label: "English" },
  vi: { label: "Tiếng Việt" },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as LanguageCode[];

export const FALLBACK_LANGUAGE: LanguageCode = "en";

export const DEFAULT_NS = "translation";

// Compile-time guard: a key in a translation file that is not in en.json (typo, stale key) fails `tsc`.
type UnknownKeys<T> = Exclude<keyof T, TranslationKeys>;
const assertNoUnknownKeys = <T extends object>(dict: T & Record<UnknownKeys<T>, never>) => dict;

export const resources: Record<LanguageCode, { [DEFAULT_NS]: TranslationResource }> = {
  en: { translation: en },
  vi: { translation: assertNoUnknownKeys(vi) },
};
