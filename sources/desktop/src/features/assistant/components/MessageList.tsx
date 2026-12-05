import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { IconAssistant } from "../../../components/icons/BrandIcons";
import type { ChatMessage } from "../lib/useConversations";
import ChartCard from "./ChartCard";
import Markdown from "./Markdown";

/** Các tin nhắn của một cuộc trò chuyện: câu hỏi bên phải (bong bóng), trả lời bên trái (chữ thường + avatar). */
export default function MessageList({ messages, thinking, draft = "", progress = "Đang tra cứu…" }: { messages: ChatMessage[]; thinking: boolean; draft?: string; progress?: string }) {
  const { t } = useTranslation();
  const endRef = useRef<HTMLDivElement>(null);

  // Luôn cuộn tới tin mới nhất.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, thinking, draft]);

  return (
    <div className="flex flex-col gap-6 py-6">
      {messages.map((m) =>
        m.role === "user" ? (
          <div key={m.id} className="flex flex-col items-end gap-1">
            <p className="max-w-[80%] rounded-2xl rounded-br-md bg-ivory px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{m.text}</p>
            {m.scope && <span className="text-[11px] text-stone-400">{m.scope}</span>}
          </div>
        ) : (
          <div key={m.id} className="flex gap-3">
            <Avatar />
            {m.error ? (
              <p className="min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm leading-relaxed text-red-700">{m.text}</p>
            ) : (
              <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
                <Markdown text={m.text} />
                {m.charts?.map((c, i) => <ChartCard key={i} chart={c} />)}
              </div>
            )}
          </div>
        ),
      )}
      {thinking && (
        <div className="flex items-start gap-3" aria-busy="true" aria-label={t("assistant.thinking")}>
          <Avatar />
          <div className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
          {draft && <Markdown text={draft} />}
          <span className="flex items-center gap-2 text-xs text-stone-500" role="status">{progress}<span className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 animate-bounce rounded-full bg-stone-400" style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </span></span>
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
}

function Avatar() {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper ring-1 ring-line">
      <IconAssistant size={22} />
    </span>
  );
}
