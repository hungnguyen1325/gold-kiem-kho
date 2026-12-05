import type { ReactNode } from "react";

/** Khung bảng của báo cáo: tiêu đề, số dòng và các nút lọc bên phải. */
export default function TableCard({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col overflow-hidden rounded-lg border border-line bg-paper ${className}`}>
      <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {subtitle && <span className="text-[11px] text-stone-400">{subtitle}</span>}
        <span className="flex-1" />
        {actions}
      </header>
      {children}
    </section>
  );
}
