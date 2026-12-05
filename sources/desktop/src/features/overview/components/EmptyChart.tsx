import type { LucideIcon } from "lucide-react";

/** Trạng thái trống của một biểu đồ: không có số liệu thì nói rõ, không vẽ số liệu giả. */
export default function EmptyChart({
  icon: Icon,
  title,
  description,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex h-[230px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-ivory/40 px-4 text-center ${className}`}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-white text-stone-400 ring-1 ring-line">
        <Icon size={19} strokeWidth={1.7} />
      </span>
      <p className="text-sm font-medium text-stone-600">{title}</p>
      {description && <p className="max-w-xs text-xs leading-relaxed text-stone-500">{description}</p>}
    </div>
  );
}
