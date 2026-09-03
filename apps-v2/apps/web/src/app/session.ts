/**
 * Session, theme and language state.
 *
 * The prototypes kept all three in `localStorage` under `salis-role`,
 * `salis-theme` and `salis-lang`, and read them directly from every screen.
 * Those keys are preserved so ported screens that still touch localStorage stay
 * consistent with the app, but the app itself reads this store.
 *
 * In production the role is not client state at all — it is a claim on the
 * access token. `hydrateFromToken` is what makes that authoritative; the
 * localStorage value is only a boot-time hint so the first paint has a nav.
 */
import { create } from "zustand";
import { DEFAULT_ROLE, resolveRole, roleMeta } from "@salis/shared";
import type { Lang, Principal, RoleId, Theme } from "@salis/shared";

const ROLE_KEY = "salis-role";
const THEME_KEY = "salis-theme";
const LANG_KEY = "salis-lang";
const ACCESS_KEY = "salis-access-token";
const REFRESH_KEY = "salis-refresh-token";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // Private mode / blocked storage — fall back to defaults rather than throw.
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* non-fatal */
  }
}

export interface SessionState {
  role: RoleId;
  user: Principal | null;
  accessToken: string | null;
  refreshToken: string | null;
  theme: Theme;
  lang: Lang;
  setRole: (role: RoleId) => void;
  setTheme: (theme: Theme) => void;
  setLang: (lang: Lang) => void;
  setTokens: (access: string | null, refresh: string | null) => void;
  signIn: (p: { user: Principal; accessToken: string; refreshToken: string }) => void;
  signOut: () => void;
}

/** Decodes the JWT payload without verifying — the API is the verifier. */
function decodeJwt(token: string): Record<string, unknown> | null {
  try {
    const [, payload] = token.split(".");
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
}

const bootAccess = read(ACCESS_KEY);
const bootClaims = bootAccess ? decodeJwt(bootAccess) : null;

export const useSession = create<SessionState>((set, get) => ({
  role: resolveRole((bootClaims?.role as string) ?? read(ROLE_KEY)),
  user: null,
  accessToken: bootAccess,
  refreshToken: read(REFRESH_KEY),
  theme: read(THEME_KEY) === "dark" ? "dark" : read(THEME_KEY) === "light" ? "light" : "dark",
  lang: read(LANG_KEY) === "ar" ? "ar" : "en",

  setRole: (role) => {
    write(ROLE_KEY, role);
    set({ role });
  },
  setTheme: (theme) => {
    write(THEME_KEY, theme);
    set({ theme });
  },
  setLang: (lang) => {
    write(LANG_KEY, lang);
    set({ lang });
  },
  setTokens: (accessToken, refreshToken) => {
    write(ACCESS_KEY, accessToken);
    write(REFRESH_KEY, refreshToken);
    set({ accessToken, refreshToken });
  },
  signIn: ({ user, accessToken, refreshToken }) => {
    write(ROLE_KEY, user.role);
    write(ACCESS_KEY, accessToken);
    write(REFRESH_KEY, refreshToken);
    set({ user, role: user.role, accessToken, refreshToken });
  },
  signOut: () => {
    write(ACCESS_KEY, null);
    write(REFRESH_KEY, null);
    write(ROLE_KEY, null);
    set({ user: null, role: DEFAULT_ROLE, accessToken: null, refreshToken: null });
    void get;
  },
}));

/** Non-hook accessor, for the ported screens' compat layer. */
export function readRole(): RoleId {
  return useSession.getState().role;
}

export function readToken(): string | null {
  return useSession.getState().accessToken;
}

/** Display identity for the sidebar user block. */
export function currentIdentity(lang: Lang) {
  const { user, role } = useSession.getState();
  const meta = roleMeta(role);
  return {
    name: user?.name ?? (lang === "ar" ? meta.demo.ar : meta.demo.name),
    roleLabel: lang === "ar" ? meta.ar : meta.label,
    email: user?.email ?? meta.demo.email,
    color: meta.color,
    icon: meta.icon,
  };
}
