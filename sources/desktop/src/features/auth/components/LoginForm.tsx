import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LogoMark } from "../../../components/icons/BrandIcons";
import { useToast } from "../../../components/ui/Toast";
import { NetworkError } from "../../../libs/api";
import { AccountBlockedError, InvalidCredentialsError } from "../actions/login";
import { useAuth } from "../lib/AuthProvider";
import { loadRememberedLogin, saveRememberedLogin } from "../lib/rememberedUser";
import { rise } from "../lib/rise";
import useLoginThrottle from "../lib/useLoginThrottle";

/** Toast ids: re-showing the same id updates the toast instead of stacking a new one. */
const TOAST_ERROR = "login-error";
const TOAST_LOCK = "login-lock";

type Status = "idle" | "submitting" | "success";

const inputClass = (invalid: boolean) =>
  `h-12 w-full rounded-lg border bg-paper pr-3 pl-11 text-[15px] text-ink outline-none transition duration-200 placeholder:text-stone-400 focus:ring-4 disabled:cursor-not-allowed disabled:opacity-60 ${
    invalid
      ? "border-red-400 focus:border-red-400 focus:ring-red-200/70"
      : "border-line hover:border-stone-300 focus:border-gold focus:ring-gold/20"
  }`;

const iconClass =
  "pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-stone-400 transition-colors group-focus-within:text-gold-deep";

export default function LoginForm({ onForgot, onLeave }: { onForgot: () => void; onLeave: () => void }) {
  const { t } = useTranslation();
  const { verify, startSession } = useAuth();
  const throttle = useLoginThrottle();
  const toast = useToast();

  const [remembered] = useState(loadRememberedLogin);
  const [username, setUsername] = useState(remembered?.username ?? "");
  const [password, setPassword] = useState(remembered?.password ?? "");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(!!remembered?.username);
  const [status, setStatus] = useState<Status>("idle");
  const [shake, setShake] = useState(false);
  const [invalid, setInvalid] = useState({ username: false, password: false });
  const [capsLock, setCapsLock] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    // A remembered login jumps straight to the password (already filled, ready to sign in).
    (remembered?.username ? passwordRef : usernameRef).current?.focus();
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, [remembered]);

  const busy = status !== "idle";
  const disabled = busy || throttle.locked;

  // Lockout lives in one toast whose countdown updates in place; unlocking replaces it with a short notice.
  const wasLocked = useRef(throttle.locked);
  useEffect(() => {
    if (throttle.locked) {
      toast.dismiss(TOAST_ERROR);
      toast.warning(t("auth.locked.title"), {
        id: TOAST_LOCK,
        description: t("auth.locked", { seconds: throttle.remainingSeconds }),
        progress: throttle.lockProgress,
      });
    } else if (wasLocked.current) {
      toast.dismiss(TOAST_LOCK);
      toast.info(t("auth.unlocked"));
      requestAnimationFrame(() => passwordRef.current?.focus());
    }
    wasLocked.current = throttle.locked;
    // lockProgress changes every tick; refreshing once per second is enough.
  }, [throttle.locked, throttle.remainingSeconds, t, toast]);

  function fail(fields: { username?: boolean; password?: boolean }) {
    setInvalid({ username: !!fields.username, password: !!fields.password });
    setShake(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (disabled) return;

    const user = username.trim();
    if (!user || !password) {
      fail({ username: !user, password: !password });
      toast.warning(t("auth.error.required"), { id: TOAST_ERROR });
      (!user ? usernameRef : passwordRef).current?.focus();
      return;
    }

    setInvalid({ username: false, password: false });
    setStatus("submitting");
    try {
      const session = await verify(user, password);
      throttle.recordSuccess();
      saveRememberedLogin(remember ? { username: user, password } : null);
      setPassword(""); // do not keep the secret in memory longer than needed
      setStatus("success");
      toast.dismiss(TOAST_ERROR);
      // success tick → page fades out → session starts
      timers.current.push(
        window.setTimeout(() => {
          onLeave();
          timers.current.push(
            window.setTimeout(() => {
              startSession(session);
              toast.success(t("auth.welcome", { name: session.user.displayName }), {
                description: t("auth.welcome.desc", {
                  time: new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
                }),
              });
            }, 420),
          );
        }, 650),
      );
    } catch (err) {
      setStatus("idle");
      setPassword("");
      if (err instanceof InvalidCredentialsError) {
        throttle.recordFailure();
        fail({ password: true });
        // attemptsLeft is read before recordFailure re-renders: one more failure has just happened.
        const left = throttle.attemptsLeft - 1;
        toast.error(t("auth.error.invalid"), {
          id: TOAST_ERROR,
          description: left > 0 && left <= 2 ? t("auth.attemptsLeft", { count: left }) : undefined,
        });
      } else if (err instanceof AccountBlockedError) {
        // Mật khẩu đúng nhưng tài khoản bị khóa / vô hiệu: không tính vào số lần nhập sai.
        fail({});
        toast.error(t("auth.error.blocked"), { id: TOAST_ERROR, description: err.message || undefined });
      } else if (err instanceof NetworkError) {
        fail({});
        toast.error(t("auth.error.network"), { id: TOAST_ERROR });
      } else {
        fail({});
        toast.error(t("auth.error.unknown"), { id: TOAST_ERROR });
      }
      requestAnimationFrame(() => passwordRef.current?.focus());
    }
  }

  const onPasswordKey = (e: KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <form onSubmit={handleSubmit} noValidate aria-busy={busy}>
      <div {...rise(0)}>
        <span className="mb-6 flex size-12 items-center justify-center rounded-full bg-paper ring-1 ring-gold ring-offset-[3px] ring-offset-ivory lg:hidden">
          <LogoMark size={32} />
        </span>
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">{t("auth.login.title")}</h1>
        <p className="mt-1.5 text-sm text-stone-500">{t("auth.login.subtitle")}</p>
        <span aria-hidden className="mt-5 block h-[3px] w-10 rounded-full bg-gold" />
      </div>

      <div className="mt-7 space-y-5">
        {/* fields — shake together on a failed attempt */}
        <div
          className={`space-y-5 ${shake ? "animate-login-shake" : ""}`}
          onAnimationEnd={(e) => e.animationName === "login-shake" && setShake(false)}
        >
        {/* username */}
        <div {...rise(1)}>
          <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-ink">
            {t("auth.username")}
          </label>
          <div className="group relative">
            <UserRound size={18} className={iconClass} />
            <input
              ref={usernameRef}
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={100}
              disabled={disabled}
              aria-invalid={invalid.username}
              className={inputClass(invalid.username)}
              placeholder={t("auth.username.placeholder")}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (invalid.username) setInvalid((v) => ({ ...v, username: false }));
              }}
            />
          </div>
        </div>

        {/* password */}
        <div {...rise(2)}>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-ink">
              {t("auth.password")}
            </label>
            <button
              type="button"
              onClick={onForgot}
              className="rounded text-sm font-medium text-gold-deep underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-gold"
            >
              {t("auth.forgot")}
            </button>
          </div>
          <div className="group relative">
            <LockKeyhole size={18} className={iconClass} />
            <input
              ref={passwordRef}
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={72} // giới hạn của bcrypt phía server
              disabled={disabled}
              aria-invalid={invalid.password}
              aria-describedby={capsLock ? "caps-lock" : undefined}
              className={`${inputClass(invalid.password)} pr-12`}
              placeholder={t("auth.password.placeholder")}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (invalid.password) setInvalid((v) => ({ ...v, password: false }));
              }}
              onKeyDown={onPasswordKey}
              onKeyUp={onPasswordKey}
              onBlur={() => {
                setCapsLock(false);
                setShowPassword(false); // never leave the password visible when focus moves away
              }}
            />
            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the field
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t("auth.password.hide") : t("auth.password.show")}
              title={showPassword ? t("auth.password.hide") : t("auth.password.show")}
              className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-stone-400 transition hover:bg-ivory hover:text-ink disabled:pointer-events-none"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {capsLock && (
            <p id="caps-lock" className="animate-login-rise mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <span className="rounded border border-amber-300 bg-amber-50 px-1 text-[10px] leading-4 font-semibold">⇪</span>
              {t("auth.capsLock")}
            </p>
          )}
        </div>

        </div>

        {/* remember username */}
        <label {...rise(3)} className="animate-login-rise flex w-fit cursor-pointer items-center gap-2.5 text-sm text-stone-600 select-none">
          <span className="relative flex size-[18px] items-center justify-center">
            <input
              type="checkbox"
              checked={remember}
              disabled={disabled}
              onChange={(e) => {
                setRemember(e.target.checked);
                // Unticking clears the stored credentials right away.
                if (!e.target.checked) saveRememberedLogin(null);
              }}
              className="peer absolute inset-0 cursor-pointer appearance-none rounded border border-stone-300 bg-paper transition checked:border-ink checked:bg-ink focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-1 focus-visible:outline-none"
            />
            <Check size={12} strokeWidth={3} className="pointer-events-none relative scale-0 text-gold transition-transform peer-checked:scale-100" />
          </span>
          {t("auth.remember")}
        </label>

        {/* submit */}
        <div {...rise(4)}>
          <button
            type="submit"
            disabled={disabled}
            className={`group relative flex h-12 w-full items-center justify-center overflow-hidden rounded-lg text-[15px] font-semibold outline-none transition duration-300 focus-visible:ring-4 focus-visible:ring-gold/40 active:scale-[0.99] disabled:cursor-default ${
              status === "success" ? "bg-gold text-ink" : "bg-ink text-paper hover:bg-ink/90"
            } ${throttle.locked ? "opacity-50" : ""}`}
          >
            {status === "submitting" && (
              <span
                aria-hidden
                className="animate-shimmer absolute inset-0 bg-[linear-gradient(110deg,transparent_30%,rgb(226_176_74/0.35)_50%,transparent_70%)] bg-[length:220%_100%]"
              />
            )}
            <span className="relative flex items-center gap-2">
              {status === "submitting" ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {t("auth.submitting")}
                </>
              ) : status === "success" ? (
                <>
                  <Check size={19} strokeWidth={3} className="animate-pop" />
                  {t("auth.success")}
                </>
              ) : (
                <>
                  {t("auth.submit")}
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </>
              )}
            </span>
          </button>
        </div>
      </div>

      <p {...rise(6)} className="animate-login-rise mt-8 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-stone-500">
        <LockKeyhole size={14} className="mt-0.5 shrink-0 text-gold-deep" />
        {t("auth.notice")}
      </p>
    </form>
  );
}
