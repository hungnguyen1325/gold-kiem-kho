import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { TabId } from "../../workspace/lib/tabs";

/** Ngữ cảnh gửi kèm câu hỏi (backend: AssistantChat.Context). report/from/to chỉ từ nút ✦ của màn. */
export interface AssistantContext {
  module: string;
  screen: string;
  branchId: string | null;
  report?: "revenue";
  from?: string | null;
  to?: string | null;
}

export type AskExtra = Pick<AssistantContext, "report" | "from" | "to">;

/** Yêu cầu từ nút ✦; n tăng mỗi lần để bấm lại cùng câu vẫn gửi. */
export interface AskRequest {
  prompt: string;
  extra?: AskExtra;
  n: number;
}

interface AssistantPanelValue {
  open: boolean;
  setOpen(v: boolean): void;
  toggle(): void;
  /** Mở khung, tạo cuộc trò chuyện mới và gửi prompt kèm ngữ cảnh của màn. */
  ask(prompt: string, extra?: AskExtra): void;
  activeModule: TabId;
  request: AskRequest | null;
}

const Ctx = createContext<AssistantPanelValue | null>(null);

/** Trạng thái khung trợ lý bên phải: mở/đóng (Ctrl+J), tab đang làm, yêu cầu từ nút ✦. */
export function AssistantPanelProvider({ activeModule, children }: { activeModule: TabId; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<AskRequest | null>(null);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const ask = useCallback((prompt: string, extra?: AskExtra) => {
    setOpen(true);
    setRequest((r) => ({ prompt, extra, n: (r?.n ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || e.key.toLowerCase() !== "j") return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  const value = useMemo(() => ({ open, setOpen, toggle, ask, activeModule, request }), [open, toggle, ask, activeModule, request]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssistantPanel() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAssistantPanel must be used inside AssistantPanelProvider");
  return v;
}
