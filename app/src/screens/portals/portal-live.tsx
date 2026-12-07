import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, PermissionDenied } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { RepositoryError } from '@/data/repository'

/** Shared pieces of the self-service portal screens (BLK-013 wave 2, pack AE).
 *
 *  Each screen reads `portalApi` itself — the registry credits a screen with the
 *  endpoint it calls, so the call lives in the screen — and uses these for the
 *  frame and the states every one of them has: loading, a refusal, a failure,
 *  a build with no API, and a value the organization has not configured yet. */

export function PortalPage({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  children: ReactNode
}) {
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon={icon} title={title} subtitle={subtitle} />
        {children}
      </div>
    )
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon={icon} title={title} subtitle={subtitle} />
      {children}
    </div>
  )
}

/** A failed portal read. A 403 is not an outage: it is staff opening a portal
 *  that shows its owner's records, or a login for a different portal. Said as
 *  such, rather than offering a retry that would fail the same way. */
export function PortalLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t, rtl } = usePreferences()
  if (error instanceof RepositoryError && error.status === 403) {
    return (
      <Card className="p-6">
        <PermissionDenied
          title={t('This portal shows its owner’s own records')}
          description={t('Sign in with the portal account these records belong to. Staff accounts have no records of their own here.')}
        />
      </Card>
    )
  }
  return (
    <Card className="p-6">
      {/* A refusal localizes; a plain read failure keeps its own sentence —
        * the portal screens throw already-worded ones the phone-composition
        * tests pin ("The tool register is unreachable."). */}
      <ErrorState
        description={
          error instanceof RepositoryError
            ? refusalText(error, t, rtl)
            : error instanceof Error && error.message
              ? error.message
              : undefined
        }
        onRetry={onRetry}
      />
    </Card>
  )
}

/** A build with no API. The portal reads one real person's records, so there is
 *  no fixture to fall back to — this names the endpoint it would read. */
export function LiveOnlyNotice({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue" aria-hidden>
          <Icon name="Info" size={16} />
        </span>
        <div className="min-w-0 text-[13px]">
          <p className="font-semibold text-heading">{t('This portal reads live records only')}</p>
          <p className="mt-0.5 text-muted">
            {t('It shows the signed-in person’s own records from the server, so there is nothing to show without one:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-[11px] text-body">{endpoint}</span>
          </p>
        </div>
      </div>
    </Card>
  )
}

/** A figure that depends on a value only the organization can decide, which it
 *  has not decided yet. Names the open decision instead of assuming a value. */
export function NotConfiguredNotice({ title, decision }: { title: string; decision: string }) {
  const { t } = usePreferences()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-tint-orange px-4 py-3">
      <span className="flex flex-shrink-0 text-salis-orange" aria-hidden>
        <Icon name="Settings" size={16} />
      </span>
      <div className="min-w-0 text-[13px]">
        <p className="font-semibold text-heading">{title}</p>
        <p className="mt-0.5 text-muted">
          {t('Not configured yet — the workshop decides this value. Open decision:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-body">{decision}</span>
        </p>
      </div>
    </div>
  )
}

/** A note that a figure is absent because nothing records it. */
export function NotTrackedNote({ children }: { children: ReactNode }) {
  return <p className="m-0 text-[12.5px] text-muted">{children}</p>
}

/** Minutes as decimal hours — the one division, at the boundary. */
export function hoursFrom(minutes: number): string {
  return (minutes / 60).toFixed(1)
}

/** Halalas to riyals for `<Money>`, at the boundary. */
export function sarFrom(halalas: number): number {
  return halalas / 100
}

/** What a failed write says: the server's bilingual `messages` half in the
 *  reader's language when it sent both (Sprint 6, live-audit M1), else the
 *  server's own sentence — it names which rule refused ("Not enough stock on
 *  hand.", pinned by technician-part-requests.test.tsx), which the generic
 *  catalogue line would hide — else the screen's fallback. */
export function writeErrorMessage(
  error: unknown,
  fallback: string,
  _t: (source: string) => string,
  rtl: boolean,
): string {
  if (error instanceof RepositoryError) {
    return (rtl ? error.messages?.ar : error.messages?.en) ?? (error.message || fallback)
  }
  return error instanceof Error && error.message ? error.message : fallback
}
