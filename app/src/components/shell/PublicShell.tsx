import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { Footer } from '@/screens/public/sections/Footer'
import { BrandLogo } from '@/components/shell/BrandLogo'

/** The marketing chrome the nine remaining `PublicPortal.*.dc.html` designs
 *  share: a 64px sticky header — logo, centred nav, theme toggle, sign-in —
 *  and the shared footer. Rendered `ungated`, entirely outside `RequireAccess`:
 *  a visitor with no session must see every page in this shell.
 *
 *  Two deliberate additions over the design source, both required by the
 *  product brief rather than drawn in the handoff:
 *  - a language toggle (Arabic is mandatory on the public site and the design
 *    files expose language only as an editor prop), and
 *  - a mobile pattern — the designs ship no `PublicPortal.*.Mobile.dc.html`,
 *    so below 1120px (see COMPACT_HEADER_QUERY) the centred nav becomes a hamburger
 *    disclosure panel. That pattern is this shell's own, not the handoff's.
 *
 *  `Marketplace` (Tier A) was retired in favour of two Tier B pages, `Parts &
 *  Accessories` and `Deals & Offers` — both composed from the section system
 *  rather than a `.dc.html` source, same as `Pricing` or `Workshop`.
 *
 *  "Request a Demo" is the one persistent commercial CTA — present here in
 *  the desktop bar and the mobile menu, so it never depends on how far a
 *  visitor has scrolled or which page they landed on. */
/** Home is the site root. On Vercel the root redirects to the static SALIS
 *  AUTO 2030 page (`public/2030/`, see `vercel.json`); a client-side route
 *  change would never reach that redirect, so links home reload the document.
 *  Where there is no redirect (dev, the native shell) the root still lands on
 *  the in-app landing screen. */
const HOME = '/'

const NAV_LINKS: { label: string; to: string; reloadDocument?: boolean }[] = [
  { label: 'Home', to: HOME, reloadDocument: true },
  { label: 'About', to: '/public-portal/about' },
  { label: 'Industries', to: '/public-portal/industries' },
  { label: 'Integrations', to: '/public-portal/integrations' },
  { label: 'Security', to: '/public-portal/security' },
  { label: 'Pricing', to: '/public-portal/pricing' },
  { label: 'Contact', to: '/public-portal/contact' },
] as const

const COMPACT_HEADER_QUERY = '(max-width: 1120px)'

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    'text-[13px] font-medium no-underline transition-colors hover:text-salis-blue hover:no-underline',
    isActive ? 'text-salis-blue' : 'text-body'
  )
}

export function PublicShell({ children }: { children: ReactNode }) {
  const { t, theme, toggleTheme, language, toggleLanguage } = usePreferences()
  // Not the app-wide 860px line: this bar's full row — logo, seven links,
  // theme, language, Request a Demo, Sign In — measures ~1106px, so between
  // 861px and there (iPad landscape, small laptops) it overflowed and wrapped
  // the wordmark. Below this the hamburger layout takes over.
  const isMobile = useMediaQuery(COMPACT_HEADER_QUERY)
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Navigating from the open menu must close it — a panel that lingers over
  // the next page is the classic hamburger bug.
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  return (
    <div data-shell="public" className="flex min-h-viewport flex-col bg-page font-ui">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only fixed start-4 top-2 z-[100] inline-flex min-h-[44px] min-w-[44px] items-center rounded-lg bg-salis-blue px-5 py-2.5 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-salis-blue focus:ring-offset-2"
      >
        {t('Skip to main content')}
      </a>

      {/* The bar sticks to the top of a page that now paints under the status
          bar, so it pads itself clear of the inset and grows by the same amount
          rather than losing 16px of its 64px row. */}
      <header className="sticky top-0 z-10 flex h-[calc(4rem+var(--safe-top))] items-center gap-2 border-b border-border bg-card pt-safe-top md:gap-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))] md:ps-[calc(2.5rem+var(--safe-start))] md:pe-[calc(2.5rem+var(--safe-end))]">
        <Link
          to={HOME}
          reloadDocument
          className="flex flex-shrink-0 items-center gap-2 no-underline hover:no-underline"
          aria-label={t('SALIS AUTO home')}
        >
          <BrandLogo
            alt=""
            className="h-9 w-9 flex-shrink-0 object-contain md:h-10 md:w-10"
          />
          {/* Below the 360px floor (docs/MOBILE_RESPONSIVE.md §3) the Arabic
              row no longer fits even without the theme toggle; the logo and
              the link's aria-label still name it. */}
          <span dir="ltr" className="hidden whitespace-nowrap font-display text-base font-extrabold text-heading min-[360px]:inline">
            SALIS AUTO
          </span>
        </Link>

        {!isMobile ? (
          <nav
            aria-label={t('Main navigation')}
            data-shell-nav="inline"
            className="flex flex-1 items-center justify-center gap-6"
          >
            {NAV_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} reloadDocument={link.reloadDocument} className={navLinkClass}>
                {t(link.label)}
              </NavLink>
            ))}
          </nav>
        ) : null}

        {/* Every control keeps its one line. On a phone the full row — logo,
            wordmark, theme, language, sign in, menu — needed ~412px in Arabic,
            so a 393px iPhone either wrapped "Sign In" or scrolled sideways.
            The theme toggle moves into the menu panel there; the language
            button keeps only its globe. */}
        <div className="ms-auto flex flex-shrink-0 items-center gap-1 md:gap-2">
          {!isMobile ? (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('Toggle theme')}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
            >
              <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('Switch language')}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border-none bg-transparent px-2 font-action text-[13px] font-medium text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            <Icon name="Globe" size={16} />
            {/* The icon plus aria-label already identify the control, so
                below `sm` the label is the one thing safe to drop. */}
            <span lang={language === 'ar' ? 'en' : 'ar'} className="hidden sm:inline">
              {language === 'ar' ? 'English' : 'عربي'}
            </span>
          </button>
          {!isMobile ? (
            <Link
              to="/public-portal/request-demo"
              className="inline-flex h-9 items-center rounded-lg border border-salis-blue px-4 font-action text-[13px] font-semibold text-salis-blue no-underline hover:no-underline"
            >
              {t('Request a Demo')}
            </Link>
          ) : null}
          <Link
            to="/login"
            className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-salis-gradient px-3 font-action text-[13px] font-semibold text-white no-underline hover:no-underline md:px-4"
          >
            {t('Sign In')}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={t('Menu')}
              aria-expanded={menuOpen}
              aria-controls="public-mobile-menu"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
            >
              <Icon name={menuOpen ? 'X' : 'Menu'} size={20} />
            </button>
          ) : null}
        </div>
      </header>

      {isMobile && menuOpen ? (
        <nav
          id="public-mobile-menu"
          aria-label={t('Main navigation')}
          className="sticky top-[calc(4rem+var(--safe-top))] z-10 flex flex-col border-b border-border bg-card py-2 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              reloadDocument={link.reloadDocument}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-2 py-3 text-[15px] font-medium no-underline hover:no-underline',
                  isActive ? 'bg-salis-blue/[.08] text-salis-blue' : 'text-body'
                )
              }
            >
              {t(link.label)}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-none bg-transparent px-2 py-3 text-start font-ui text-[15px] font-medium text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue"
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={16} />
            {t('Toggle theme')}
          </button>
          <Link
            to="/public-portal/request-demo"
            className="mt-2 inline-flex h-11 items-center justify-center rounded-lg bg-salis-gradient px-4 font-action text-[15px] font-semibold text-white no-underline hover:no-underline"
          >
            {t('Request a Demo')}
          </Link>
        </nav>
      ) : null}

      {/* Focusable (not tabbable) so the skip link actually moves focus here;
          without it focus stays on <body> and the next Tab restarts the header. */}
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <Footer />
    </div>
  )
}
