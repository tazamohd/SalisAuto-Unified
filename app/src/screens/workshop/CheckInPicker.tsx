import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import type { JobRow } from './stages'

/** P1-4 (H9): the check-in job card picker.
 *
 *  Two faces of one list. With no card on file the page IS the picker — the
 *  cards waiting at check-in, and the way to raise a new one for a role that may — instead of the
 *  bare «بطاقة العمل غير موجودة» over a dead form the sidebar's «رحلة العمل»
 *  used to land on. With the demo build's first card on the page
 *  (no `?id` in the URL), the same list is the strip above the form: every
 *  OTHER waiting card is one click away, named by its code, customer and
 *  vehicle, and the new-card button goes where cards are raised. */
export function CheckInPicker({ current }: { current?: string }) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const { can } = useSession()
  const mayRaise = can('jobcards', 'c')
  /* Asked of the server by stage. The list used to read the first page of
   * every card, oldest first, and keep the waiting ones, so a workshop past its
   * hundredth job card was told that nobody was waiting. */
  const jobs = useCollection('jobs', { filter: { stage: 'checkin' }, pageSize: MAX_PAGE_SIZE })
  /* `stage` is the API's column; the design fixture predates it, so a fixture
   * row is simply never "waiting" and the list says so honestly. */
  const waiting = (jobs.data ?? []).filter(
    (row) => (row as JobRow).stage === 'checkin' && row.st !== 'cancelled' && row.id !== current,
  )
  const nobodyWaiting = !current && !jobs.isLoading && !jobs.isError && waiting.length === 0

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 flex items-center gap-1.5 font-display text-sm font-bold text-heading">
          <Icon name="ListChecks" size={15} className="text-salis-blue" />
          {t('Choose a job card to check in')}
        </p>
        {/* The way to raise a card: the Job Cards screen's own modal owns the
         * form, so the button goes there rather than restating it. */}
        {nobodyWaiting || !mayRaise ? null : (
          <Button variant="outline" size="sm" onClick={() => navigate('/job-cards')}>
            <Icon name="Plus" size={14} />
            {t('New job card')}
          </Button>
        )}
      </div>
      {jobs.isLoading ? (
        <Loading inline label={t('Loading job cards...')} />
      ) : jobs.isError ? (
        <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      ) : nobodyWaiting ? (
        <EmptyState
          icon="ClipboardList"
          title={t('No vehicles waiting')}
          description={t(
            mayRaise ? 'No job cards are waiting at check-in. Raise one to begin.' : 'No job cards are waiting at check-in.',
          )}
          primaryAction={mayRaise ? { label: 'New job card', onClick: () => navigate('/job-cards') } : undefined}
        />
      ) : waiting.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('No other job cards are waiting at check-in.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {waiting.map((row) => (
            <li key={row.id} className="border-0 border-t border-solid border-border first:border-t-0">
              <Link
                to={`/workshop-check-in?id=${encodeURIComponent(row.id)}`}
                className="flex min-h-11 flex-wrap items-center gap-3 px-1 py-2 no-underline hover:bg-inset"
              >
                <span dir="ltr" className="font-mono text-[13px] font-semibold text-salis-blue">{row.id}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-body">{row.cust} · {row.veh}</span>
                <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={15} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
