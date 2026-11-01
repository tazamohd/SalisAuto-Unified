import { createContext, useContext, type ReactNode } from 'react'

/** Which routes own their own mobile chrome, and how a screen reaches the nav.
 *
 *  THE PROBLEM THIS SOLVES. `AppShell` renders `MobileHeader` — a 56px bar
 *  with a hamburger, avatar and controls — above every screen below 860px, and
 *  gives the screen a padded `<main>` that is itself the scroll container. The
 *  workshop-flow artboards draw mobile differently: the screen's *own* navy
 *  header is the top of the viewport, the body is the only scrolling region,
 *  and a tab bar or action bar sits below it, outside the scroll. A screen
 *  cannot produce that from inside a padded scroller — it would nest a second
 *  scroller and stack two headers.
 *
 *  So a ported screen opts in here, and `AppShell` hands it the whole column:
 *  no `MobileHeader`, no page padding, no backdrop, `overflow-hidden`, and the
 *  screen renders `MobileTopHeader` / body / `MobileTabBar` itself.
 *
 *  WHY A ROUTE LIST rather than a flag the screen sets. A child telling its
 *  parent "I own the header" can only do so after it has rendered, so the
 *  shell would paint its own header first and remove it on the next frame —
 *  a visible double header on every navigation. The route is known before
 *  anything renders. The list is the smallest shared edit a ported screen
 *  needs, and `check-design-coverage` tracks ported screens independently, so
 *  a screen that is ported and missing from here shows up as a design-review
 *  finding rather than as silence.
 *
 *  WHY THIS DOES NOT WEAKEN THE TABLET GATE. `e2e/tablet.spec.ts` requires a
 *  visible `button[aria-label]` matching /^open menu$/i on every
 *  `data-shell="app"` route at a mobile width — 441 routes ratcheted at zero —
 *  and the design's root header has no hamburger. It does not need one: the
 *  artboards reach navigation through the tab bar's fourth item, "More", and
 *  `MobileTabBar`'s `onOpenNav` renders that item as exactly such a button.
 *  The drawer it opens is the one `AppShell` already owns. So the contract is
 *  met as written and the gate is untouched — which is the whole reason this
 *  shape was chosen over editing the spec. A screen that opts in here and does
 *  not pass `onOpenNav` to its tab bar will fail that gate, correctly.
 */
/** Empty until a screen actually draws the chrome.
 *
 *  A route listed here gets no `MobileHeader` from the shell, so adding it
 *  before the screen renders `MobileTopHeader` and a `MobileTabBar` leaves that
 *  screen with no header and no way to reach navigation — and fails the tablet
 *  gate, correctly. Each workshop-flow screen adds its own route in the commit
 *  that gives it its chrome, not before. */
const OWNS_MOBILE_CHROME: ReadonlySet<string> = new Set<string>([])

export function ownsMobileChrome(pathname: string): boolean {
  return OWNS_MOBILE_CHROME.has(pathname)
}

interface MobileNavValue {
  /** Opens the shell's navigation drawer — what the tab bar's "More" does. */
  openNav: () => void
}

const MobileNavContext = createContext<MobileNavValue | null>(null)

export function MobileNavProvider({
  openNav,
  children,
}: {
  openNav: () => void
  children: ReactNode
}) {
  return <MobileNavContext.Provider value={{ openNav }}>{children}</MobileNavContext.Provider>
}

/** The drawer opener, for a screen rendering its own `MobileTabBar`.
 *
 *  Returns `undefined` outside an `AppShell` — the customer app, the portals
 *  and the kiosk have their own shells and no drawer to open — so a screen can
 *  pass it straight through to `onOpenNav` and get the design's "More" only
 *  where there is navigation behind it. */
export function useMobileNav(): (() => void) | undefined {
  return useContext(MobileNavContext)?.openNav
}
