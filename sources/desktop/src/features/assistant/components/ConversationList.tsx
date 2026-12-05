import { MessageSquare, SquarePen, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Conversation } from "../lib/useConversations";

const DAY = 86_400_000;

/** Nhóm theo thời gian như ChatGPT: Hôm nay / 7 ngày qua / Cũ hơn. */
function groupOf(updatedAt: number): "today" | "week" | "older" {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  if (updatedAt >= startOfToday) return "today";
  if (updatedAt >= startOfToday - 6 * DAY) return "week";
  return "older";
}

/** Cột trái: nút "Cuộc trò chuyện mới" và lịch sử. */
export default function ConversationList({
  items,
  activeId,
  onPick,
  onNew,
  onDelete,
}: {
  items: Conversation[];
  activeId: string | null;
  onPick: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const groups = (["today", "week", "older"] as const)
    .map((g) => ({ g, items: items.filter((c) => groupOf(c.updatedAt) === g) }))
    .filter((x) => x.items.length > 0);

  return (
    <aside className="flex w-[270px] shrink-0 flex-col border-r border-line bg-paper">
      <div className="p-3">
        <button
          type="button"
          onClick={onNew}
          className="flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink outline-none transition-colors hover:border-gold hover:bg-ivory/60 focus-visible:ring-2 focus-visible:ring-gold/50"
        >
          <SquarePen size={16} className="text-gold-deep" />
          {t("assistant.new")}
        </button>
      </div>

      <nav aria-label={t("assistant.history")} className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {groups.length === 0 && <p className="px-3 py-6 text-center text-xs text-stone-400">{t("assistant.history.empty")}</p>}
        {groups.map(({ g, items: list }) => (
          <section key={g} className="mb-3">
            <h3 className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.12em] text-stone-400 uppercase">{t(`assistant.group.${g}`)}</h3>
            <ul>
              {list.map((c) => {
                const on = c.id === activeId;
                return (
                  <li key={c.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => onPick(c.id)}
                      aria-current={on ? "page" : undefined}
                      title={c.title}
                      className={`flex w-full items-center gap-2 rounded-md py-2 pr-8 pl-3 text-left text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-gold/50 ${
                        on ? "bg-gold/15 font-medium text-ink" : "text-stone-600 hover:bg-ivory"
                      }`}
                    >
                      <MessageSquare size={14} className={`shrink-0 ${on ? "text-gold-deep" : "text-stone-400"}`} />
                      <span className="truncate">{c.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c.id)}
                      title={t("assistant.delete")}
                      aria-label={t("assistant.delete")}
                      className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-stone-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus-visible:opacity-100"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
    </aside>
  );
}
