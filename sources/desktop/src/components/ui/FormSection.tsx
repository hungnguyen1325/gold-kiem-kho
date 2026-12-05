import type { ReactNode } from "react";

/** Khối trong form: tiêu đề chữ hoa màu vàng, kẻ ngang tới mép phải. */
export default function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline gap-2">
        <h3 className="text-xs font-bold tracking-[0.08em] text-gold-deep uppercase">{title}</h3>
        <span aria-hidden className="h-px flex-1 self-center bg-line" />
      </div>
      {children}
    </section>
  );
}
