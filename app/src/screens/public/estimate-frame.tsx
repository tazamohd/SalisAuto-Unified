/** The approval page's own shell, kept beside `EstimateApproval.tsx` so that
 *  file stays readable in one sitting. */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Where the board's back arrow and "Back to tracking" go: the customer app's
 *  service tracking (`CustomerJob.dc.html`). A visitor from an SMS with no
 *  customer session is sent to sign in by that route's own guard. */
export const TRACKING_ROUTE = '/customer-app/service-tracking'

/** The board's page: a navy title bar with the back arrow and a two-line
 *  heading, one scrolling column, and an optional action bar pinned at the
 *  foot. The page is outside every app shell, so it draws its own. */
export function Frame({
  code,
  jobCode,
  footer,
  children,
}: {
  code?: string
  jobCode?: string | null
  footer?: ReactNode
  children: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <div className="min-h-dvh bg-page text-body">
      <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
        <header className="sticky top-0 z-10 flex items-center gap-2 bg-salis-navy pb-3 pe-4 ps-2 pt-[calc(0.75rem+var(--safe-top,0px))] text-white">
          <Link
            to={TRACKING_ROUTE}
            aria-label={t('Back')}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-white no-underline hover:text-white hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
          >
            <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={22} />
          </Link>
          <h1 className="m-0 flex min-w-0 flex-1 flex-col text-[17px] font-bold text-on-navy">
            <span className="truncate">{t('Estimate approval')}</span>
            {code ? (
              <span dir="ltr" translate="no" className="max-w-full self-start truncate font-mono text-xs font-normal text-white/70">
                {jobCode ? `${code} · ${jobCode}` : code}
              </span>
            ) : null}
          </h1>
        </header>

        <main className="flex flex-1 animate-fade-up flex-col gap-3.5 p-4 motion-reduce:animate-none">{children}</main>

        {footer ? (
          <div className="sticky bottom-0 flex flex-col gap-1.5 border-t border-border bg-card px-4 pb-[calc(0.75rem+var(--safe-bottom,0px))] pt-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}
