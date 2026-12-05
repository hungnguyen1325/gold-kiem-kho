import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useTopDialogBody } from "../win/DialogWindow";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  /** Showing a toast with an id that is already on screen updates it in place (no new toast). */
  id?: string;
  variant?: ToastVariant;
  title: string;
  description?: ReactNode;
  /** Auto-dismiss after this many ms. `Infinity` keeps it until dismissed. Defaults per variant. */
  duration?: number;
  /** 0..1 — shows a determinate bar (e.g. a countdown) instead of the timer bar; the toast stays until dismissed. */
  progress?: number;
}

interface ToastItem extends Required<Pick<ToastOptions, "id" | "variant" | "title">> {
  description?: ReactNode;
  duration: number;
  progress?: number;
  /** Bumped on every update: restarts the timer and plays the "bump" animation. */
  revision: number;
  leaving: boolean;
}

interface ToastApi {
  show: (options: ToastOptions) => string;
  success: (title: string, options?: Omit<ToastOptions, "title" | "variant">) => string;
  error: (title: string, options?: Omit<ToastOptions, "title" | "variant">) => string;
  warning: (title: string, options?: Omit<ToastOptions, "title" | "variant">) => string;
  info: (title: string, options?: Omit<ToastOptions, "title" | "variant">) => string;
  dismiss: (id: string) => void;
}

const MAX_VISIBLE = 4;
const EXIT_MS = 220;
const DEFAULT_DURATION: Record<ToastVariant, number> = { success: 4000, info: 4000, warning: 6000, error: 6000 };

const VARIANT: Record<
  ToastVariant,
  { icon: ComponentType<{ size?: number; strokeWidth?: number }>; medal: string; bar: string; stripe: string; role: "status" | "alert" }
> = {
  success: { icon: CircleCheck, medal: "bg-emerald-50 text-emerald-600 ring-emerald-200", bar: "bg-emerald-500", stripe: "bg-emerald-500", role: "status" },
  error: { icon: CircleAlert, medal: "bg-red-50 text-red-600 ring-red-200", bar: "bg-red-500", stripe: "bg-red-500", role: "alert" },
  warning: { icon: TriangleAlert, medal: "bg-amber-50 text-amber-600 ring-amber-200", bar: "bg-amber-500", stripe: "bg-amber-500", role: "alert" },
  info: { icon: Info, medal: "bg-ivory text-gold-deep ring-gold/50", bar: "bg-gold", stripe: "bg-gold", role: "status" },
};

const ToastContext = createContext<ToastApi | null>(null);

let seq = 0;

/** App-wide toast notifications. Mount once near the root; call `useToast()` anywhere below. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const removeTimers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    if (removeTimers.current.has(id)) return;
    removeTimers.current.set(
      id,
      window.setTimeout(() => {
        removeTimers.current.delete(id);
        setToasts((list) => list.filter((t) => t.id !== id || !t.leaving));
      }, EXIT_MS),
    );
  }, []);

  const show = useCallback(
    (o: ToastOptions) => {
      const id = o.id ?? `toast-${++seq}`;
      const variant = o.variant ?? "info";
      const duration = o.progress !== undefined ? Infinity : (o.duration ?? DEFAULT_DURATION[variant]);

      // An update cancels a pending removal of the same id.
      const pending = removeTimers.current.get(id);
      if (pending) {
        clearTimeout(pending);
        removeTimers.current.delete(id);
      }

      setToasts((list) => {
        const existing = list.find((t) => t.id === id);
        const next: ToastItem = {
          id,
          variant,
          title: o.title,
          description: o.description,
          duration,
          progress: o.progress,
          revision: existing ? existing.revision + 1 : 0,
          leaving: false,
        };
        if (existing) return list.map((t) => (t.id === id ? next : t));
        return [...list, next];
      });
      return id;
    },
    [],
  );

  // Keep at most MAX_VISIBLE: the oldest ones leave first.
  useEffect(() => {
    const visible = toasts.filter((t) => !t.leaving);
    visible.slice(0, Math.max(0, visible.length - MAX_VISIBLE)).forEach((t) => dismiss(t.id));
  }, [toasts, dismiss]);

  useEffect(() => {
    const timers = removeTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (title, opts) => show({ ...opts, title, variant: "success" }),
      error: (title, opts) => show({ ...opts, title, variant: "error" }),
      warning: (title, opts) => show({ ...opts, title, variant: "warning" }),
      info: (title, opts) => show({ ...opts, title, variant: "info" }),
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

/* ---------------------------------------------------------------- view */

function ToastViewport({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: string) => void }) {
  const { t } = useTranslation();
  // Đang mở hộp thoại dạng cửa sổ riêng: hiện thông báo trong cửa sổ đó cho khỏi bị che.
  const dialogBody = useTopDialogBody();
  const viewport = (
    <section
      aria-label={t("toast.region")}
      className={`pointer-events-none fixed right-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col ${dialogBody ? "top-3" : "top-14"}`}
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={() => onDismiss(item.id)} />
      ))}
    </section>
  );
  return dialogBody ? createPortal(viewport, dialogBody) : viewport;
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const { t } = useTranslation();
  const v = VARIANT[item.variant];
  const Icon = v.icon;
  const timed = Number.isFinite(item.duration);

  // Auto-dismiss timer that pauses while hovered; restarts on every update.
  const remaining = useRef(item.duration);
  const startedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  // onDismiss is a new function on every render: keep it in a ref so the timer is not restarted by re-renders.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });

  const run = useCallback(() => {
    if (!Number.isFinite(remaining.current)) return;
    startedAt.current = Date.now();
    timer.current = window.setTimeout(() => dismissRef.current(), remaining.current);
  }, []);

  useEffect(() => {
    remaining.current = item.duration;
    setPaused(false);
    run();
    return () => clearTimeout(timer.current);
  }, [item.revision, item.duration, run]);

  const pause = () => {
    if (!timed || paused) return;
    clearTimeout(timer.current);
    remaining.current -= Date.now() - startedAt.current;
    setPaused(true);
  };
  const resume = () => {
    if (!timed || !paused) return;
    setPaused(false);
    run();
  };

  // Enter once; afterwards a small "bump" when the toast is updated (e.g. the same error again).
  const [entered, setEntered] = useState(false);
  const [bump, setBump] = useState(false);
  const firstRevision = useRef(item.revision);
  useEffect(() => {
    if (item.revision !== firstRevision.current) setBump(true);
  }, [item.revision]);

  return (
    // Outer grid row collapses smoothly on exit so the stack slides up.
    <div
      className={`grid transition-[grid-template-rows,margin] duration-200 ease-out ${
        item.leaving ? "mb-0 grid-rows-[0fr]" : "mb-2.5 grid-rows-[1fr]"
      }`}
    >
      <div className="min-h-0">
        <div
          role={v.role}
          aria-live={v.role === "alert" ? "assertive" : "polite"}
          aria-atomic="true"
          onMouseEnter={pause}
          onMouseLeave={resume}
          onFocus={pause}
          onBlur={resume}
          onAnimationEnd={(e) => {
            if (e.animationName === "toast-in") setEntered(true);
            if (e.animationName === "toast-bump") setBump(false);
          }}
          className={`pointer-events-auto relative flex gap-3 overflow-hidden rounded-lg border border-line bg-paper py-3 pr-10 pl-4 shadow-[0_14px_36px_-14px_rgb(19_41_75/0.4)] ${
            item.leaving ? "animate-toast-out" : bump ? "animate-toast-bump" : entered ? "" : "animate-toast-in"
          }`}
        >
          <span aria-hidden className={`absolute inset-y-0 left-0 w-[3px] ${v.stripe}`} />

          <span className={`mt-px flex size-8 shrink-0 items-center justify-center rounded-full ring-1 ${v.medal}`}>
            <Icon size={17} strokeWidth={2.2} />
          </span>

          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-sm leading-snug font-semibold text-ink">{item.title}</p>
            {item.description && <div className="mt-0.5 text-[13px] leading-snug text-stone-600">{item.description}</div>}
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("toast.close")}
            title={t("toast.close")}
            className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-md text-stone-400 outline-none hover:bg-ivory hover:text-ink focus-visible:ring-2 focus-visible:ring-gold"
          >
            <X size={15} />
          </button>

          {/* timer bar (auto-dismiss) or determinate bar (e.g. countdown) */}
          {item.progress !== undefined ? (
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-line/60">
              <span
                className={`block h-full transition-[width] duration-1000 ease-linear ${v.bar}`}
                style={{ width: `${Math.max(0, Math.min(1, item.progress)) * 100}%` }}
              />
            </span>
          ) : (
            timed && (
              <span
                key={item.revision}
                aria-hidden
                className={`animate-toast-timer absolute inset-x-0 bottom-0 h-[3px] origin-left ${v.bar} opacity-70`}
                style={{ animationDuration: `${item.duration}ms`, animationPlayState: paused ? "paused" : "running" }}
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
