import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { ErrorState, Loading } from '@/components/ui/States'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useFloorJobs } from '../workshop-ops/floor-jobs'
import { JobCardForm } from './JobCardForm'
import { jobStatusFor, railLabelFor, type JobRow } from './stages'

/** How many cards the inline picker lists before pointing at the full queue.
 *  A picker inside a notice is a shortcut, not the registry. */
const PICKER_LIMIT = 6

/** The card picker a stage screen shows when it was opened with no `?id=`
 *  (audit H9: the sidebar's «رحلة العمل» entry lands here bare).
 *
 *  Each row links back into the *same* stage screen with that card chosen, so
 *  picking never changes where the user stood. «New job card» opens the same
 *  `JobCardForm` the job queue and the reception desk use — one creation path,
 *  and the form already navigates to the saved card. */
export function StageCardPicker() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const { pathname } = useLocation()
  const [creating, setCreating] = useState(false)
  /* The floor board's own read: one full page per floor stage, delivered and
   * cancelled cards dropped. Page 1 of the whole collection would not do — it
   * is the oldest 25 cards, and once those have left the floor the picker
   * would show none of the cars still in the workshop. */
  const jobs = useFloorJobs('')

  const open: readonly JobRow[] = jobs.columns.flatMap((column) => column.rows)
  const listed = open.slice(0, PICKER_LIMIT)

  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {jobs.isLoading ? (
        <Loading inline label="Loading job cards..." />
      ) : jobs.error ? (
        /* A failed read is not "no cards" — say so and offer the retry. */
        <ErrorState description={refusalText(jobs.error, t, rtl)} onRetry={jobs.refetch} />
      ) : listed.length === 0 ? (
        <p className="m-0 text-[13px] text-muted">{t('No open job cards on the board.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {listed.map((job) => (
            <li key={job._id ?? job.id}>
              <Link
                to={`${pathname}?id=${encodeURIComponent(job.id)}`}
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded border border-border bg-card px-3 py-1.5 no-underline transition-colors hover:border-salis-blue/40 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
              >
                <span dir="ltr" className="font-mono text-[13px] font-semibold text-salis-blue">
                  {job.id}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-body">
                  {job.cust} · {job.veh}
                </span>
                <StatusChip tone={toneOf(jobStatusFor(job).key)}>{t(railLabelFor(job.stage))}</StatusChip>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {can('jobcards', 'c') ? (
        <>
          <Button variant="secondary" className="self-start" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={16} />
            {t('New Job Card')}
          </Button>
          <JobCardForm open={creating} onClose={() => setCreating(false)} />
        </>
      ) : null}
    </div>
  )
}
