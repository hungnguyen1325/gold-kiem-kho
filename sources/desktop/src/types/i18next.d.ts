import "i18next";
import type en from "../libs/i18n/locales/en.json";

// Type-safe keys for `t()` from `useTranslation()`; `en.json` is the source of truth.
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    keySeparator: false;
    nsSeparator: false;
    resources: {
      translation: typeof en;
    };
  }
}
