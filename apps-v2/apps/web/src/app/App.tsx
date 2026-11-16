import React from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { SCREEN_ROUTES, type ScreenRoute } from "@/screens/index.generated";
import { useSession } from "./session";
import { canScreen, dirFor, homeForRole, RBAC_UNGATED } from "@salis/shared";
import { ScreenFallback } from "./ScreenFallback";

/** Matches the breakpoint the prototypes' own mobile queries use. */
const MOBILE_QUERY = "(max-width: 860px)";

function useIsMobile(): boolean {
  const [mobile, setMobile] = React.useState(
    () => typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches
  );
  React.useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile;
}

/**
 * Applies theme and direction to the document.
 *
 * The ported screens each set `.dark` and `dir` on their own root element (the
 * prototypes had no shared shell). Mirroring it on <html> makes the page
 * background and scrollbars agree with the screen, and gives new components a
 * single place to read from.
 */
function useDocumentChrome() {
  const theme = useSession((s) => s.theme);
  const lang = useSession((s) => s.lang);
  React.useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.setAttribute("dir", dirFor(lang));
    root.setAttribute("lang", lang);
  }, [theme, lang]);
}

/**
 * Route guard. handoff/README.md §"Enforce on both sides": the frontend hides,
 * the API re-checks. A denied screen redirects to the role's home rather than
 * rendering an empty shell.
 */
function Guarded({ screen }: { screen: ScreenRoute }) {
  const role = useSession((s) => s.role);
  const isMobile = useIsMobile();

  const allowed = RBAC_UNGATED.includes(screen.key) || canScreen(screen.key, role);
  if (!allowed) return <Navigate to="/unauthorized" replace />;

  // Prefer the matching variant; fall back to whichever the design shipped.
  const Component = (isMobile ? screen.mobile ?? screen.desktop : screen.desktop ?? screen.mobile)!;
  return (
    <React.Suspense fallback={<ScreenFallback />}>
      <Component />
    </React.Suspense>
  );
}

function RootRedirect() {
  const role = useSession((s) => s.role);
  const token = useSession((s) => s.accessToken);
  return <Navigate to={token ? homeForRole(role) : "/login"} replace />;
}

function NotFound() {
  const location = useLocation();
  const screen = SCREEN_ROUTES.find((s) => s.key === "Error404");
  if (screen) return <Guarded screen={screen} />;
  return <div style={{ padding: 32 }}>No screen for {location.pathname}</div>;
}

export default function App() {
  useDocumentChrome();

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      {SCREEN_ROUTES.map((screen) => (
        <React.Fragment key={screen.route}>
          <Route path={screen.route} element={<Guarded screen={screen} />} />
          {/*
            Detail screens were reached as `?id=` in the prototypes. Accepting a
            path param too means `/customer-detail/CUS-1` works without touching
            the ported screen, which still reads `query.get("id")`.
          */}
          <Route path={`${screen.route}/:id`} element={<Guarded screen={screen} />} />
        </React.Fragment>
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
