export const SESSION_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

const TOKEN_COOKIE = "wt_auth_token";
const USER_COOKIE = "wt_current_user";
const EXPIRY_COOKIE = "wt_session_exp";

const buildCookieAttributes = (maxAgeSeconds: number) => {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  return `max-age=${Math.max(0, Math.floor(maxAgeSeconds))}; path=/; SameSite=Strict${secure}`;
};

const setCookie = (name: string, value: string, maxAgeSeconds: number) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; ${buildCookieAttributes(maxAgeSeconds)}`;
};

const getCookie = (name: string): string | null => {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
};

const deleteCookie = (name: string) => {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${name}=; max-age=0; path=/; SameSite=Strict${secure}`;
};

export interface StoredUser {
  id: string;
  email: string;
  name: string;
}

export const setAuthCookies = (
  token: string,
  user: StoredUser,
  ttlMs: number = SESSION_TIMEOUT_MS
): number => {
  const expiresAt = Date.now() + ttlMs;
  const maxAgeSec = Math.floor(ttlMs / 1000);

  setCookie(TOKEN_COOKIE, token, maxAgeSec);
  setCookie(USER_COOKIE, JSON.stringify(user), maxAgeSec);
  setCookie(EXPIRY_COOKIE, String(expiresAt), maxAgeSec);

  // Clean up any legacy localStorage session keys
  localStorage.removeItem("authToken");
  localStorage.removeItem("currentUser");

  return expiresAt;
};

export const getAuthTokenCookie = (): string | null => getCookie(TOKEN_COOKIE);

export const getCurrentUserCookie = (): StoredUser | null => {
  const raw = getCookie(USER_COOKIE);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
};

export const getSessionExpiryCookie = (): number | null => {
  const raw = getCookie(EXPIRY_COOKIE);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
};

export const refreshAuthCookies = (maxExpMs?: number): number | null => {
  const token = getAuthTokenCookie();
  const user = getCurrentUserCookie();
  if (!token || !user) return null;

  let ttlMs = SESSION_TIMEOUT_MS;
  if (maxExpMs) {
    const remainingJwtMs = maxExpMs - Date.now();
    if (remainingJwtMs <= 0) {
      clearAuthCookies();
      return null;
    }
    ttlMs = Math.min(SESSION_TIMEOUT_MS, remainingJwtMs);
  }

  return setAuthCookies(token, user, ttlMs);
};

export const clearAuthCookies = () => {
  deleteCookie(TOKEN_COOKIE);
  deleteCookie(USER_COOKIE);
  deleteCookie(EXPIRY_COOKIE);
  localStorage.removeItem("authToken");
  localStorage.removeItem("currentUser");
};
