import { Link } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { Card } from '@/components/ui/Card'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AssignTechnicianControl } from '@/screens/workshop/AssignTechnician'
import { railLabelFor, type JobRow } from '@/screens/workshop/stages'
import type { BayBoardEntry } from './ops-api'

/** The two panels `TechBoard.dc.html` draws beside the bays: the technicians
 *  and the jobs still waiting for one.
 *
 *  Both are read from collections the workshop already serves, nothing derived
 *  on the client from a partial page:
 *
 *  - **Technicians** — the `technicians` collection (name, specialty, active
 *    job count) and, for the car a technician has in a bay, the live bay board.
 *    The board's clocked-time-on-job and efficiency columns are not drawn:
 *    nothing records when work on a job began (the bay board says so itself) and
 *    the per-technician efficiency is an all-time report on another screen,
 *    where a "today" figure here would mislabel it.
 *  - **Unassigned** — job cards still on the floor with no technician. The
 *    assignment itself is the job card's own `AssignTechnicianControl`, so the
 *    role gate, the duration advice and the server's refusal wording are the
 *    ones the job card already has. */

/** Statuses after which a card needs no technician. */
const CLOSED_STATUSES = new Set(['completed', 'delivered', 'cancelled'])

export function TechniciansPanel({ entries }: { entries: readonly BayBoardEntry[] }) {
  const { t } = usePreferences()
  const techs = useCollection('technicians', { sort: 'name:asc', pageSize: MAX_PAGE_SIZE })

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 font-display text-base font-bold text-heading">
        <Bilingual en="Technicians" inline />
      </h2>
      {techs.isError ? (
        <ErrorState description={techs.error?.message} onRetry={() => void techs.refetch()} />
      ) : techs.isLoading ? (
        <Loading label="Loading technicians..." />
      ) : (techs.data ?? []).length === 0 ? (
        <EmptyState icon="Users" title={t('No technicians yet')} description={t('Technicians added to this workshop appear here.')} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {(techs.data ?? []).map((tech) => {
            const id = (tech as { _id?: string })._id ?? tech.name
            const inBay = entries.find((entry) => entry.technician?.id === id)
            return (
              <li key={id}>
                <Link
                  to={`/technician-management?tech=${encodeURIComponent(id)}`}
                  className="flex min-h-[60px] items-center gap-3 rounded-xl border border-solid border-border bg-card p-3 text-body no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
                >
                  <span
                    aria-hidden="true"
                    className={
                      inBay
                        ? 'flex size-10 shrink-0 items-center justify-center rounded-full bg-salis-blue text-sm font-semibold text-white'
                        : 'flex size-10 shrink-0 items-center justify-center rounded-full bg-chip text-sm font-semibold text-heading'
                    }
                  >
                    {tech.name.trim().charAt(0)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-heading">{tech.name}</span>
                      {inBay || tech.jobs !== null ? (
                        <StatusChip tone={inBay ? 'done' : 'neutral'}>
                          {inBay ? t('In a bay') : (tech.jobs ?? 0) > 0 ? t('Has jobs') : t('No active job')}
                        </StatusChip>
                      ) : null}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {tech.specialty ? t(tech.specialty) : t('Technician')}
                      {inBay?.job ? ` · ${inBay.job.vehicle ?? ''}` : ''}
                    </span>
                  </span>
                  {inBay?.job?.code ? <MonoId id={inBay.job.code} /> : null}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export function UnassignedQueue() {
  const { t } = usePreferences()
  const jobs = useCollection('jobs', { pageSize: MAX_PAGE_SIZE })
  const waiting = ((jobs.data ?? []) as readonly JobRow[]).filter(
    (job) => !job.assignedTechId && !CLOSED_STATUSES.has(job.st ?? '') && job.stage !== 'invoiced' && job.stage !== 'closed' && job.stage !== 'delivery',
  )

  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="m-0 font-display text-base font-bold text-heading">
        <Bilingual en="Unassigned" inline />
        {jobs.isSuccess ? (
          <span dir="ltr" className="ms-2 font-mono text-label font-normal text-muted">{waiting.length}</span>
        ) : null}
      </h2>
      {jobs.isError ? (
        <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
      ) : jobs.isLoading ? (
        <Loading label="Loading job cards..." />
      ) : waiting.length === 0 ? (
        <EmptyState icon="CheckCircle" title={t('Every job has a technician')} description={t('Jobs waiting for a technician appear here.')} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {waiting.map((job) => (
            <li key={job.id} className="flex flex-col gap-2 rounded-xl border border-solid border-border p-3">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold text-heading">{job.veh}</span>
                  <span className="text-xs text-muted">
                    {job.cust} · {t(railLabelFor(job.stage))}
                  </span>
                </span>
                <MonoId id={job.id} />
              </span>
              <AssignTechnicianControl job={job} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
