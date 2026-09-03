/**
 * Bridges generated screens (plain class components) to the app's router,
 * session and locale — things the prototypes reached for globally via
 * `location.href` and `localStorage`.
 *
 * The transpiler rewrites `location.href = "X.dc.html"` into `this.navigate("/route")`,
 * which resolves through the `navigate` prop injected here.
 */
import React from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSession } from "@/app/session";
import { api } from "@/app/api";
import type { Lang, Principal, RoleId, Theme } from "@salis/shared";

export interface SignInResult {
  user: Principal;
  home: string;
}

export interface ScreenRuntime {
  /** Client-side navigation; replaces the prototypes' full page loads. */
  navigate: (to: string) => void;
  /** Route params, for detail screens reached as `/customers/:id`. */
  params: Record<string, string | undefined>;
  /** `?id=` style lookups the prototypes used for detail pages. */
  query: URLSearchParams;
  pathname: string;
  role: RoleId;
  theme: Theme;
  lang: Lang;
  setTheme: (t: Theme) => void;
  setLang: (l: Lang) => void;
  /**
   * Real authentication against `POST /auth/login`, for the Login screen — see
   * tools/patches/Login.mjs. Rejects with the API's error message.
   */
  signIn: (credentials: { email: string; password: string }) => Promise<SignInResult>;
  signOut: () => Promise<void>;
}

export function withScreenRuntime<P extends object>(
  Screen: React.ComponentType<P & ScreenRuntime>
): React.FC<Omit<P, keyof ScreenRuntime>> {
  const Wrapped: React.FC<Omit<P, keyof ScreenRuntime>> = (props) => {
    const navigate = useNavigate();
    const location = useLocation();
    const params = useParams();
    const [query] = useSearchParams();
    const { role, theme, lang, setTheme, setLang } = useSession();

    const go = React.useCallback(
      (to: string) => {
        if (/^https?:\/\//i.test(to)) {
          window.location.href = to;
          return;
        }
        navigate(to);
      },
      [navigate]
    );

    const signIn = React.useCallback(
      async ({ email, password }: { email: string; password: string }) => {
        const res = await api.post<{
          accessToken: string;
          refreshToken: string;
          user: Principal;
          home: string;
        }>("/auth/login", { email, password }, { auth: false });
        useSession.getState().signIn(res);
        return { user: res.user, home: res.home };
      },
      []
    );

    const signOut = React.useCallback(async () => {
      const { refreshToken, signOut: clear } = useSession.getState();
      try {
        await api.post("/auth/logout", { refreshToken }, { auth: false });
      } finally {
        // Always clear locally: a failed call must not strand a signed-in shell.
        clear();
        navigate("/login");
      }
    }, [navigate]);

    return (
      <Screen
        {...(props as P)}
        navigate={go}
        signIn={signIn}
        signOut={signOut}
        params={params}
        query={query}
        pathname={location.pathname}
        role={role}
        theme={theme}
        lang={lang}
        setTheme={setTheme}
        setLang={setLang}
      />
    );
  };
  Wrapped.displayName = `withScreenRuntime(${Screen.displayName || Screen.name || "Screen"})`;
  return Wrapped;
}
