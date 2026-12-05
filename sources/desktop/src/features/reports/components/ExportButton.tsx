import { useState } from "react";
import { FileSpreadsheet, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "../../../components/ui/Toast";

/** Nút xuất Excel dùng chung trong các báo cáo: chờ ghi file xong mới báo, kèm đường dẫn đã lưu. */
export default function ExportButton({ onClick, label }: { onClick: () => Promise<string>; label: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const path = await onClick();
      toast.success(t("common.export.saved"), {
        description: <span className="break-all">{t("common.export.savedTo", { path })}</span>,
      });
    } catch (err) {
      toast.error(t("common.export.failed"), { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-stone-600 transition-colors outline-none hover:border-gold hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-wait disabled:opacity-60"
    >
      {busy ? <LoaderCircle size={13} className="animate-spin" /> : <FileSpreadsheet size={13} />}
      {label}
    </button>
  );
}
