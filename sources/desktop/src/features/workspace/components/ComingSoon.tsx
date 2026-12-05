import { useTranslation } from "react-i18next";
import { getModule, type ModuleId } from "../../modules/lib/modules";

/** Placeholder for a module that has no screen yet. */
export default function ComingSoon({ module }: { module: ModuleId }) {
  const { t } = useTranslation();
  const info = getModule(module);

  return (
    <div className="p-6">
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <info.icon size={64} className="mb-3" />
        <h1 className="text-lg font-semibold text-slate-900">{t(info.label)}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("start.comingSoon")}</p>
      </div>
    </div>
  );
}
