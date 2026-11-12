import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useControlRoomHome } from './data'
import { crHref } from './nav'
import { useCrText } from './text'

const CHIP = cn(
  'inline-flex h-11 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border px-4 text-sm font-semibold no-underline',
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
)

/** The header's live status: the incident in progress, who is on call, and
 *  the requests waiting. Each is a link while its screen is routed and plain
 *  text until then. Renders nothing until the home read has data — and
 *  nothing at all against a server that does not serve it yet. */
export function TopbarStatus() {
  const { t } = usePreferences()
  const text = useCrText()
  const { data } = useControlRoomHome()
  if (!data) return null

  const incident = data.activeIncident
  const incidentHref = incident ? crHref('incident', incident.id) : null
  const staffHref = crHref('staff')
  const requestsHref = crHref('requests')
  const pending = data.counts.requestsPending

  return (
    <>
      {incident ? (
        <StatusChip href={incidentHref} className="border-orange-tint-border bg-orange-tint text-orange-ink">
          <Icon name="AlertTriangle" size={16} />
          {`${t('Incident in progress')} · ${text.component(incident.component, 'short')}`}
        </StatusChip>
      ) : null}
      {data.onCall ? (
        <StatusChip href={staffHref} className="border-border bg-card text-body">
          {`${t('On call')}: ${text.firstName(data.onCall)}`}
        </StatusChip>
      ) : null}
      {requestsHref && pending > 0 ? (
        <Link
          to={requestsHref}
          aria-label={`${t('Requests')}, ${pending} ${t('awaiting review')}`}
          className={cn(CHIP, 'relative w-11 border-border bg-card px-0 text-body')}
        >
          <Icon name="Bell" size={20} />
          <span
            dir="ltr"
            aria-hidden="true"
            className="absolute end-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-salis-orange px-1 text-[11px] font-semibold text-on-orange"
          >
            {pending}
          </span>
        </Link>
      ) : null}
    </>
  )
}

function StatusChip({ href, className, children }: { href: string | null; className: string; children: ReactNode }) {
  if (href) {
    return (
      <Link to={href} className={cn(CHIP, className)}>
        {children}
      </Link>
    )
  }
  return <span className={cn(CHIP, className)}>{children}</span>
}
