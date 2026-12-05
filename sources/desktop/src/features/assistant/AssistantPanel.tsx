import { History, SquarePen, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconAssistant } from "../../components/icons/BrandIcons";
import IconButton from "../../components/ui/IconButton";
import { useAuth } from "../auth/lib/AuthProvider";
import { useBranch } from "../branches/lib/BranchProvider";
import { getModule } from "../modules/lib/modules";
import { HOME_TAB } from "../workspace/lib/tabs";
import { streamAssistant, type QuickAction } from "./actions/assistant";
import Composer from "./components/Composer";
import ConversationList from "./components/ConversationList";
import MessageList from "./components/MessageList";
import { useAssistantPanel, type AskExtra, type AssistantContext } from "./lib/AssistantPanelProvider";
import { suggestionsFor } from "./lib/suggestions";
import { useConversations } from "./lib/useConversations";

const WIDTH_KEY = "assistant.panelWidth";
const MIN_WIDTH = 320;
const MAX_WIDTH = 640;
const clampWidth = (w: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(w)));
/** Cửa sổ từ 1440 px: khung nằm cạnh; hẹp hơn: trượt đè. */
const DOCK_MIN_WINDOW = 1440;
/** Nhiều màn (Bán hàng, Bảng giá, Chi nhánh…) đặt min-w-[1080px]: nằm cạnh chỉ khi màn còn đủ chỗ, kẻo bị cuộn ngang, khuất nút. */
const MIN_SCREEN = 1080;

/** Gợi ý ứng với nút tra cứu nhanh: backend trả số liệu cố định, không gọi AI. */
const QUICK_OF: Record<string, QuickAction> = { "assistant.suggest.revenue": "revenue", "assistant.suggest.pending": "pending" };

function useDocked(panelWidth: number) {
  const [windowWidth, setWindowWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const on = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return windowWidth >= DOCK_MIN_WINDOW && windowWidth - panelWidth >= MIN_SCREEN;
}

/**
 * Khung trợ lý AI bên phải, có ở mọi tab. Luôn được gắn (chỉ ẩn) để đóng/mở không mất hội thoại.
 * Ngữ cảnh (tab, chi nhánh) đọc lúc gửi câu hỏi, không phải lúc mở khung.
 */
export default function AssistantPanel() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { selected } = useBranch();
  const { open, setOpen, activeModule, request } = useAssistantPanel();
  const chats = useConversations(user?.id ?? "anonymous");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [thinking, setThinking] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [progress, setProgress] = useState("Đang tra cứu…");
  const [width, setWidth] = useState(() => clampWidth(Number(localStorage.getItem(WIDTH_KEY)) || 400));
  const docked = useDocked(width);
  const pending = useRef<AbortController | null>(null);
  const handled = useRef(0);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    try {
      localStorage.setItem(WIDTH_KEY, String(width));
    } catch {
      /* bị chặn: chỉ không nhớ được */
    }
  }, [width]);
  const active = chats.get(activeId);

  const screen = activeModule === HOME_TAB ? t("tabs.functions") : t(getModule(activeModule).label);
  const branch = selected?.name ?? t("branch.all");

  const send = async (text: string, quickAction?: QuickAction, extra?: AskExtra, fresh = false) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 100_000);
    const context: AssistantContext = { module: activeModule, screen, branchId: selected?.id ?? null, ...extra };
    const scope = t("assistant.askedFrom", { screen, branch });
    const current = fresh ? null : active;
    let id = current?.id ?? null;
    if (id) chats.append(id, "user", text, { scope });
    else {
      id = chats.start(text, scope);
      setActiveId(id);
    }
    setShowHistory(false);
    // Bỏ các câu báo lỗi trước đó: trợ lý không cần thấy chúng.
    const history = [...(current?.messages ?? []).filter((m) => !m.error), { id: "", role: "user" as const, text, at: Date.now() }];
    setThinking(id);
    setDraft("");
    setProgress("Đang tra cứu…");
    let partial = "";
    try {
      const { reply, charts, checkedAt } = await streamAssistant(history, (event) => {
        if (event.type === "reset") { partial = ""; setDraft(""); }
        if (event.type === "delta") { partial += event.data; setDraft(partial); setProgress("Đang trả lời…"); }
        if (event.type === "status") setProgress(event.data);
      }, controller.signal, quickAction, context);
      const stamp = checkedAt ? `\n\n_${quickAction ? "Nguồn: dữ liệu phần mềm" : "Trợ lý AI"} · Hoàn tất lúc ${new Date(checkedAt).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok", hour12: false })} (UTC+7)._` : "";
      chats.append(id, "assistant", reply + stamp, { charts });
    } catch (err) {
      // Lỗi từ backend (chưa cấu hình khóa AI, chi nhánh không tồn tại…) có câu báo riêng; mất mạng / quá giờ thì báo chung.
      const message = controller.signal.aborted ? "Đã dừng trả lời hoặc hết thời gian chờ." : err instanceof Error ? err.message : t("assistant.failed");
      chats.append(id, "assistant", (partial ? partial + "\n\n— Câu trả lời chưa hoàn tất —\n" : "") + message, { error: true });
    } finally {
      window.clearTimeout(timeout);
      pending.current = null;
      setDraft("");
      setThinking((x) => (x === id ? null : x));
    }
  };

  // Nút ✦ trên màn: mỗi yêu cầu mới (n tăng) gửi một lần, vào cuộc trò chuyện mới.
  useEffect(() => {
    if (!request || request.n === handled.current) return;
    handled.current = request.n;
    void send(request.prompt, undefined, request.extra, true);
  }, [request]); // chỉ theo request: send đọc ngữ cảnh của lần vẽ hiện tại

  const asideRef = useRef<HTMLElement>(null);
  // Mở khung (nút, Ctrl+J) là gõ được ngay.
  useEffect(() => {
    if (open) asideRef.current?.querySelector("textarea")?.focus();
  }, [open]);
  const resizeTo = (clientX: number) => {
    const right = asideRef.current?.getBoundingClientRect().right;
    if (right !== undefined) setWidth(clampWidth(right - clientX));
  };

  const chip = "rounded-full border border-line bg-paper px-3 py-1.5 text-ink hover:border-gold disabled:opacity-50";

  return (
    <aside
      ref={asideRef}
      aria-label={t("assistant.panel.title")}
      style={{ width }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) setOpen(false);
      }}
      className={`${open ? "flex" : "hidden"} flex-col border-l border-line bg-paper ${docked ? "relative shrink-0" : "absolute inset-y-0 right-0 z-30 shadow-xl"}`}
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("assistant.panel.resize")}
        aria-valuemin={MIN_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && resizeTo(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setWidth((w) => clampWidth(w + 16));
          if (e.key === "ArrowRight") setWidth((w) => clampWidth(w - 16));
        }}
        className="absolute inset-y-0 -left-1 z-20 w-2 cursor-col-resize outline-none hover:bg-gold/30 focus-visible:bg-gold/40"
      />

      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
        <IconAssistant size={24} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-ink">{t("assistant.panel.title")}</h2>
          <p className="truncate text-[11px] text-stone-500" title={t("assistant.panel.scope", { screen, branch })}>
            {t("assistant.panel.scope", { screen, branch })}
          </p>
        </div>
        <IconButton icon={History} size="sm" label={t("assistant.history")} onClick={() => setShowHistory((v) => !v)} />
        <IconButton icon={SquarePen} size="sm" label={t("assistant.new")} onClick={() => { setActiveId(null); setShowHistory(false); }} />
        <IconButton icon={X} size="sm" label={t("assistant.panel.close")} onClick={() => setOpen(false)} />
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col bg-ivory/40">
        {showHistory && (
          <div className="absolute inset-y-0 left-0 z-10 flex shadow-lg">
            <ConversationList
              items={chats.list}
              activeId={activeId}
              onPick={(id) => { setActiveId(id); setShowHistory(false); }}
              onNew={() => { setActiveId(null); setShowHistory(false); }}
              onDelete={(id) => {
                chats.remove(id);
                if (thinking === id) pending.current?.abort();
                if (id === activeId) setActiveId(null);
              }}
            />
          </div>
        )}

        {active ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            <MessageList messages={active.messages} thinking={thinking === active.id} draft={thinking === active.id ? draft : ""} progress={progress} />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-y-auto px-4 pb-2">
            <p className="text-base font-semibold text-ink">{t("assistant.hello", { name: user?.displayName ?? "" })}</p>
            {suggestionsFor(activeModule).map((k) => (
              <button
                key={k}
                type="button"
                disabled={thinking !== null}
                onClick={() => void send(t(k), QUICK_OF[k])}
                className="rounded-xl border border-line bg-paper px-3 py-2 text-left text-sm text-stone-600 outline-none transition-colors hover:border-gold hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 disabled:opacity-50"
              >
                {t(k)}
              </button>
            ))}
          </div>
        )}

        <div className="shrink-0 px-4 pt-2 pb-3">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-stone-500">
            <span>{t("assistant.quick", { branch })}</span>
            <button type="button" disabled={thinking !== null} className={chip} onClick={() => void send(t("assistant.quick.revenue.ask", { branch }), "revenue")}>
              {t("assistant.quick.revenue")}
            </button>
            <button type="button" disabled={thinking !== null} className={chip} onClick={() => void send(t("assistant.quick.pending.ask", { branch }), "pending")}>
              {t("assistant.quick.pending")}
            </button>
          </div>
          <Composer key={activeId ?? "new"} disabled={thinking !== null} onSend={(text) => void send(text)} />
          {thinking && <button type="button" className="mt-2 text-sm text-stone-600 hover:text-ink" onClick={() => pending.current?.abort()}>{t("assistant.stop")}</button>}
          <p className="mt-2 text-center text-[11px] text-stone-400">{t("assistant.disclaimer")}</p>
        </div>
      </div>
    </aside>
  );
}
