export interface RankItem {
  id: string;
  label: string;
  value: number;
  hint?: string;
}

/** Bảng xếp hạng ngang (sản phẩm bán chạy). */
export default function RankBars({ items, format }: { items: RankItem[]; format: (n: number) => string }) {
  if (items.length === 0) return null;
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <ol className="flex min-h-[230px] flex-col gap-4 py-1">
      {items.map((item, i) => (
        <li key={item.id} className="flex shrink-0 items-start gap-3">
          <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-stone-400">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className="truncate text-[13px] font-medium text-ink" title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-ink">{format(item.value)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ivory">
              <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }} />
            </div>
            {item.hint && <p className="mt-0.5 text-[11px] text-stone-400">{item.hint}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
