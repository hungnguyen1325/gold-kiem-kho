import { useEffect, useState } from "react";

/** Biểu đồ trợ lý gửi kèm câu trả lời (backend: AssistantChat.Chart). */
export interface AssistantChart {
  type: "bar" | "line" | "pie";
  title: string;
  unit: string;
  labels: string[];
  series: { name: string; values: number[] }[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Epoch ms. */
  at: number;
  charts?: AssistantChart[];
  /** Câu trả lời là thông báo lỗi (không gửi lại cho trợ lý trong lần hỏi sau). */
  error?: boolean;
  /** Câu hỏi: ngữ cảnh lúc hỏi, vd. "Hỏi từ: Tồn kho · CN Quận 1". */
  scope?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}

const TITLE_MAX = 60;
const newId = () => crypto.randomUUID();

/** Tiêu đề cuộc trò chuyện: câu hỏi đầu tiên, cắt ngắn. */
const titleOf = (text: string) => {
  const line = text.trim().replace(/\s+/g, " ");
  return line.length > TITLE_MAX ? `${line.slice(0, TITLE_MAX - 1)}…` : line;
};

function load(key: string): Conversation[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * Lịch sử trò chuyện với trợ lý, lưu trên máy (localStorage) riêng cho từng tài khoản.
 * Mới cập nhật đứng đầu.
 */
export function useConversations(accountId: string) {
  const key = `assistant.conversations.${accountId}`;
  // Giữ kèm khóa: đổi tài khoản thì nạp lại, không ghi lịch sử của người này sang khóa của người kia.
  const [state, setState] = useState(() => ({ key, items: load(key) }));
  if (state.key !== key) setState({ key, items: load(key) });
  const items = state.key === key ? state.items : [];
  const setItems = (f: (xs: Conversation[]) => Conversation[]) => setState((s) => ({ ...s, items: f(s.items) }));

  useEffect(() => {
    try {
      localStorage.setItem(state.key, JSON.stringify(state.items));
    } catch {
      /* hết chỗ / bị chặn: chỉ không nhớ được */
    }
  }, [state]);

  const message = (role: ChatMessage["role"], text: string, extra?: Pick<ChatMessage, "charts" | "error" | "scope">): ChatMessage => ({
    id: newId(),
    role,
    text,
    at: Date.now(),
    ...extra,
  });

  return {
    list: [...items].sort((a, b) => b.updatedAt - a.updatedAt),
    get: (id: string | null) => items.find((c) => c.id === id) ?? null,
    /** Tạo cuộc trò chuyện mới bắt đầu bằng câu hỏi `text`; trả về id. */
    start(text: string, scope?: string): string {
      const c: Conversation = { id: newId(), title: titleOf(text), messages: [message("user", text, { scope })], updatedAt: Date.now() };
      setItems((xs) => [c, ...xs]);
      return c.id;
    },
    append(id: string, role: ChatMessage["role"], text: string, extra?: Pick<ChatMessage, "charts" | "error" | "scope">) {
      setItems((xs) => xs.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message(role, text, extra)], updatedAt: Date.now() } : c)));
    },
    remove(id: string) {
      setItems((xs) => xs.filter((c) => c.id !== id));
    },
  };
}
