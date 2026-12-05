/** Remembered login (username + password), stored in localStorage at the user's request. */
const REMEMBER_KEY = "auth.rememberedUser";

export interface RememberedLogin {
  username: string;
  password: string;
}

export function loadRememberedLogin(): RememberedLogin | null {
  const raw = localStorage.getItem(REMEMBER_KEY);
  if (!raw) return null;
  // Older versions stored only the username as a plain string: keep them working.
  try {
    const parsed = JSON.parse(raw) as Partial<RememberedLogin> | null;
    if (typeof parsed?.username === "string" && typeof parsed?.password === "string") {
      return { username: parsed.username, password: parsed.password };
    }
  } catch {
    // Not JSON — legacy username-only value.
  }
  return { username: raw, password: "" };
}

export function saveRememberedLogin(value: RememberedLogin | null) {
  if (value) localStorage.setItem(REMEMBER_KEY, JSON.stringify(value));
  else localStorage.removeItem(REMEMBER_KEY);
}
