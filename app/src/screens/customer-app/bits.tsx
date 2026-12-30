import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Small shared pieces for the customer-app screens wired in BLK-013 (pack
 *  AH1). Kept apart from `CustomerApp.tsx` so those screens can graduate into
 *  their own files without touching the ones that stay there. */

/** A plain statement inside the app frame — what this surface cannot do, or
 *  what a figure is and is not. The same treatment `CustomerApp.tsx`'s
 *  `AppNote` uses, so the two read as one app. */
export function AppNotice({ children, icon = 'Info' }: { children: ReactNode; icon?: string }) {
  return (
    <p className="m-0 flex items-start gap-2 rounded-xl border border-border bg-inset px-3.5 py-3 text-xs leading-relaxed text-muted">
      <Icon name={icon} size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
      <span className="min-w-0">{children}</span>
    </p>
  )
}

/** A plain statement inside the app frame — what this surface cannot do, or
 *  what a figure is and is not, in the customer's own words.
 *
 *  Lives here rather than in `CustomerApp.tsx` so the screens that graduate
 *  into their own files can carry it with them. */
export function AppNote({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 rounded-xl border border-border bg-inset px-3.5 py-3 text-xs leading-relaxed text-muted">
      {children}
    </p>
  )
}

/** On a build with no API the live-only accessors are null. Rather than show a
 *  substitute, the screen names the endpoint it would read. */
export function LiveOnlyNotice({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <AppNotice>
      {t('This screen reads live data only, and this build has no API connected:')}{' '}
      <span dir="ltr" translate="no" className="font-mono text-xs text-body">
        {endpoint}
      </span>
    </AppNotice>
  )
}

/** Why a request failed, in the customer's terms where the status says it. */
export function failureText(error: unknown, t: (s: string) => string): string | undefined {
  const status = (error as { status?: number } | null)?.status
  if (status === 403) return t('This is only visible to the customer account it belongs to.')
  return (error as { message?: string } | null)?.message
}

/** The navy band a customer screen opens with (`C02-Home` … `C10-Rate` in the
 *  customer-flow canvas). It continues the shell's own navy header, so the
 *  brand row and the screen's title read as one block: the band bleeds to the
 *  frame's edges through the shell's padding (safe areas included) and sits
 *  flush under the header. Navy in both themes, like the sidebar. */
export function AppNavyBand({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={
        '-mt-4 -ms-[calc(1rem+var(--safe-start))] -me-[calc(1rem+var(--safe-end))] flex flex-col gap-3 bg-salis-navy pb-4 pt-1 text-on-navy ps-[calc(0.5rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))] ' +
        (className ?? '')
      }
    >
      {children}
    </div>
  )
}

/** The customer-flow canvas's screen title: a back chevron and a two-line
 *  heading on the navy band, the second line a muted caption (a job card
 *  number, or the English of the title). It sits under the shell's own header
 *  rather than replacing it, because `CustomerAppShell` owns the brand, theme
 *  and notifications row every customer screen shares — the two navy blocks
 *  meet edge to edge. The chevron is swapped by name in Arabic, never rotated:
 *  there is no `rtl:` variant to rotate with. `children` go under the title,
 *  still on the band (the tracking screen's ready-by panel). */
export function AppScreenTitle({
  back,
  title,
  caption,
  children,
}: {
  back: string
  title: string
  caption?: ReactNode
  children?: ReactNode
}) {
  const { t, rtl } = usePreferences()
  return (
    <AppNavyBand>
      <div className="flex items-center gap-1">
        <Link
          to={back}
          aria-label={t('Back')}
          className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-on-navy no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-bright"
        >
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={22} />
        </Link>
        <h1 className="m-0 flex min-w-0 flex-col text-lg font-bold leading-6 text-on-navy">
          <span className="truncate">{title}</span>
          {caption ? <span className="truncate font-ui text-xs font-normal text-on-navy-muted">{caption}</span> : null}
        </h1>
      </div>
      {children ? <div className="ps-2">{children}</div> : null}
    </AppNavyBand>
  )
}
