import type { TOptions } from "i18next";
import i18n from "./i18n";
import type { TranslationKeys } from "./languages";

/**
 * Translate outside React components (services, constants, Tauri event handlers...).
 * Inside components prefer `useTranslation()` so the UI re-renders on language change.
 */
export const translate = (key: TranslationKeys, options: TOptions = {}): string =>
  i18n.t(key, options);
