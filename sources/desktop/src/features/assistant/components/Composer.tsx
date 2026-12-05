import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";

const MAX_HEIGHT = 200;

/**
 * Ô nhập câu hỏi: tự cao theo nội dung; Enter gửi, Shift+Enter xuống dòng.
 */
export default function Composer({ disabled, onSend }: { disabled: boolean; onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [text]);

  const send = () => {
    const v = text.trim();
    if (!v || disabled) return;
    onSend(v);
    setText("");
    ref.current?.focus();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="flex items-end gap-2 rounded-2xl border border-line bg-white p-2 pl-4 shadow-[0_8px_30px_-18px_rgb(19_41_75/0.45)] transition-colors focus-within:border-gold"
    >
      <textarea
        ref={ref}
        rows={1}
        value={text}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={t("assistant.placeholder")}
        aria-label={t("assistant.placeholder")}
        className="max-h-[200px] min-h-6 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-ink outline-none placeholder:text-stone-400"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        title={t("assistant.send")}
        aria-label={t("assistant.send")}
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-paper outline-none transition-opacity hover:bg-ink/85 focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-30"
      >
        <ArrowUp size={18} strokeWidth={2.4} />
      </button>
    </form>
  );
}
