import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { crDestination, crHref, type CrKey } from './nav'
import { CrLinkRow, CrPanel, useUndoToast } from './parts'
import { fill } from './text'

interface Specimen {
  key: string
  icon: string
  /** Blue for a calm state (empty, offline, permission), orange for a
   *  failure — the palette has no red. */
  tone: 'blue' | 'orange'
  title: string
  description: string
  action: string
  /** The Control Room screen this state appears on. */
  on: CrKey
}

/** «حالات غرفة التحكم» — the Control Room's screen states, as a reference
 *  for building its screens (CRStates.Web / .iOS): three empty states, three
 *  failures, and the connection and permission states, each with the one
 *  action that resolves it.
 *
 *  Every card is a specimen, not a live state: its button says so in the
 *  toast rather than acting on a record, and the card links to the screen
 *  the state belongs to once that screen is routed. The live states
 *  themselves are `EmptyState`, `ErrorState` and `PermissionDenied`
 *  (`components/ui/States.tsx`), which every Control Room screen uses. */
export function CRStates() {
  const { t } = usePreferences()

  const empty: Specimen[] = [
    {
      key: 'no-tickets',
      icon: 'Inbox',
      tone: 'blue',
      title: t('No open tickets'),
      description: t('Every ticket is resolved. The average reply today was 6 minutes.'),
      action: t('Show resolved'),
      on: 'tickets',
    },
    {
      key: 'no-requests',
      icon: 'ListChecks',
      tone: 'blue',
      title: t('No requests to review'),
      description: t('New requests appear here, each with its SLA.'),
      action: t('Show approved'),
      on: 'requests',
    },
    {
      key: 'no-results',
      icon: 'Search',
      tone: 'blue',
      title: t('No results'),
      description: t('No tenant has that name or CR number. Try the mobile number.'),
      action: t('Clear the search'),
      on: 'tenants',
    },
  ]

  const errors: Specimen[] = [
    {
      key: 'health-failed',
      icon: 'AlertTriangle',
      tone: 'orange',
      title: t('Could not load platform health'),
      description: t('The monitoring source is not answering. The last reading was 4 minutes ago.'),
      action: t('Retry'),
      on: 'health',
    },
    {
      key: 'template-failed',
      icon: 'AlertTriangle',
      tone: 'orange',
      title: t('Could not convert the workshop’s template'),
      description: t('The file is password-protected. Ask the workshop for another copy.'),
      action: t('Ask for a file'),
      on: 'requests',
    },
    {
      key: 'announcement-failed',
      icon: 'AlertTriangle',
      tone: 'orange',
      title: t('The announcement did not reach everyone'),
      description: t('It reached 201 of 214 · 13 numbers are not valid.'),
      action: t('Show the numbers'),
      on: 'comms',
    },
  ]

  const access: Specimen[] = [
    {
      key: 'offline',
      icon: 'WifiOff',
      tone: 'blue',
      title: t('You are offline'),
      description: t('We keep your replies and send them when the connection is back.'),
      action: t('Reconnect'),
      on: 'home',
    },
    {
      key: 'no-permission',
      icon: 'Lock',
      tone: 'blue',
      title: t('No permission'),
      description: t('Refunds above SAR 1,000 need the general manager.'),
      action: t('Ask for approval'),
      on: 'billing',
    },
    {
      key: 'session-ended',
      icon: 'LogIn',
      tone: 'blue',
      title: t('Your session ended'),
      description: t('Sign in again with two-factor verification.'),
      action: t('Sign in'),
      on: 'home',
    },
  ]

  return (
    <>
      <PageHeader
        title={t('Control Room states')}
        titleEn="Control Room states"
        subtitle={t('Empty, error, offline and permission · a reference for building the screens')}
      />
      <SpecimenSection title={t('Empty')} specimens={empty} />
      <SpecimenSection title={t('Errors')} specimens={errors} />
      <SpecimenSection title={t('Connection and permissions')} specimens={access} />
    </>
  )
}

function SpecimenSection({ title, specimens }: { title: string; specimens: readonly Specimen[] }) {
  return (
    <CrPanel title={title}>
      <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 desktop:grid-cols-3">
        {specimens.map((s) => (
          <SpecimenCard key={s.key} specimen={s} />
        ))}
      </div>
    </CrPanel>
  )
}

function SpecimenCard({ specimen: s }: { specimen: Specimen }) {
  const { t, rtl } = usePreferences()
  const say = useUndoToast()
  const destination = crDestination(s.on)
  const screen = rtl ? destination.ar : destination.en
  const href = crHref(s.on)

  return (
    <article className="flex flex-col rounded-lg border border-border bg-inset">
      <div className="flex flex-1 flex-col items-center gap-2 px-4 py-6 text-center">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-14 w-14 items-center justify-center rounded-full',
            s.tone === 'orange' ? 'bg-orange-tint text-orange-ink' : 'bg-blue-tint text-blue-ink',
          )}
        >
          <Icon name={s.icon} size={24} />
        </span>
        <h3 className="m-0 text-base font-semibold text-heading">{s.title}</h3>
        <p className="m-0 max-w-[280px] text-sm text-muted">{s.description}</p>
        <Button
          variant={s.tone === 'orange' ? 'secondary' : 'primary'}
          className="mt-1 min-h-11"
          onClick={() => say(fill(t('Preview only · «{action}» acts on {screen}'), { action: s.action, screen }))}
        >
          {s.action}
        </Button>
      </div>
      <div className="px-4 pb-1">
        {href ? (
          <CrLinkRow to={href} title={screen} caption={t('Where this state appears')} />
        ) : (
          <p className="m-0 flex min-h-[52px] flex-col justify-center border-t border-border">
            <span className="text-sm font-semibold text-body">{screen}</span>
            <span className="text-xs text-muted">{t('Where this state appears')}</span>
          </p>
        )}
      </div>
    </article>
  )
}
