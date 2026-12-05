import { authRequest } from "../../../libs/api";
import { authStream } from "../../../libs/api/session";
import type { AssistantContext } from "../lib/AssistantPanelProvider";
import type { AssistantChart, ChatMessage } from "../lib/useConversations";

export interface AssistantReply {
  reply: string;
  charts: AssistantChart[];
  checkedAt?: string;
}

export type QuickAction = "pending" | "revenue";
export type AssistantEvent = { type: "delta" | "reset" | "status" | "error"; data: string } | { type: "done"; data: AssistantReply };

export async function streamAssistant(messages: ChatMessage[], onEvent: (event: AssistantEvent) => void, signal: AbortSignal, quickAction?: QuickAction, context?: AssistantContext): Promise<AssistantReply> {
  const response = await authStream("/assistant/chat/stream", {
    method: "POST", body: { messages: messages.slice(-MAX_TURNS).map(({ role, text }) => ({ role, text })), quickAction, context }, signal, accept: "application/x-ndjson",
  });
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Không nhận được luồng trả lời.");
  const decoder = new TextDecoder();
  let buffer = "";
  let result: AssistantReply | undefined;
  const consume = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as AssistantEvent;
    if (event.type === "error") throw new Error(event.data);
    if (event.type === "done") result = event.data;
    onEvent(event);
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let end: number;
      while ((end = buffer.indexOf("\n")) >= 0) {
        consume(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
      }
      if (done) break;
    }
    consume(buffer);
    if (!result) throw new Error("Kết nối bị ngắt. Câu trả lời chưa hoàn tất; vui lòng thử lại.");
    return result;
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

/** Trợ lý cần tra nhiều công cụ nên lâu hơn API thường (mặc định 15 giây). */
const TIMEOUT_MS = 180_000;
/** Backend nhận tối đa 40 lượt: gửi các lượt gần nhất. */
const MAX_TURNS = 40;

/** Gửi cuộc trò chuyện (lượt cuối là câu hỏi mới) cho trợ lý AI ở backend: /api/assistant/chat. */
export function askAssistant(messages: ChatMessage[]): Promise<AssistantReply> {
  return authRequest<AssistantReply>("/assistant/chat", {
    method: "POST",
    body: { messages: messages.slice(-MAX_TURNS).map(({ role, text }) => ({ role, text })) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}
