import { PanelLeftOpen } from "lucide-react";
import { card } from "../../features/sales/components/ui";

/** Dải dọc thay cho cây nhóm khi đã ẩn: bấm để hiện lại. */
export default function TreeToggle({ label, onShow }: { label: string; onShow: () => void }) {
  return (
    <button
      type="button"
      onClick={onShow}
      title={label}
      aria-label={label}
      className={`${card} flex w-10 shrink-0 flex-col items-center gap-3 py-3 text-stone-500 hover:text-ink`}
    >
      <PanelLeftOpen size={17} />
      <span className="text-xs font-semibold tracking-wide [writing-mode:vertical-rl]">{label}</span>
    </button>
  );
}
