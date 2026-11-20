import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AssignTechnicianControl } from '@/screens/workshop/AssignTechnician'
import { railLabelFor, type JobRow } from '@/screens/workshop/stages'
import { AbsentNote } from './OpsKit'
import { useFloorJobs } from './floor-jobs'

/** The technician and unassigned-queue halves of the TechBoard artboard
 *  (`project/workshop-flow/TechBoard{,.Mobile}.dc.html`), beside the bays.
 *
 *  Both read the same floor the Floor Board reads — `useFloorJobs`, one server
 *  list per stage — so a technician's current job and the unassigned queue are
 *  the live job cards, not a separate roster.
 *
 *  What the board draws and this does not, on purpose:
 *  - **On shift / utilisation / billed ÷ clocked.** No figure here would be
 *    honest: shift presence is the time clock's, and efficiency is per job on
 *    Technician KPIs. They are named as absent, never shown as a number.
 *  - **Time on the current job.** The job timer is read by the technician who
 *    runs it; this board does not hold anyone else's running clock.
 *  - **The "suggestion only" card.** Nothing produces that suggestion.
 *
 *  **Unassigned means the server said so.** An API row carries
 *  `assignedTechId: null` when nobody holds the card; a fixture row carries no
 *  such field at all. Only the first counts as unassigned — a fixture build
 *  says it cannot tell rather than listing every card as waiting.
 *
 *  **Free and unassigned need the whole floor.** A technician's list holds only
 *  their own cards, so everyone else would look free and the queue would look
 *  empty. Both panels therefore take `complete` — the bay board's own
 *  `occupancyComplete` — and claim neither while it is false. */

interface TechnicianRow {
  _id?: string
  name?: string
  specialty?: string
}

const jobLink = (job: JobRow) => `/job-card-detail?id=${encodeURIComponent(job._id ?? job.id)}`

function useFloor() {
  const floor = useFloorJobs('')
  const jobs = useMemo(() => floor.columns.flatMap((column) => column.rows), [floor.columns])
  return { ...floor, jobs }
}

export function TechniciansPanel({ complete }: { complete: boolean }) {
  const { t } = usePreferences()
  const floor = useFloor()
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })

  const onJob = useMemo(() => {
    const byTech = new Map<string, JobRow[]>()
    for (const job of floor.jobs) {
      if (!job.assignedTechId) continue
      byTech.set(job.assignedTechId, [...(byTech.get(job.assignedTechId) ?? []), job])
    }
    return byTech
  }, [floor.jobs])

  const rows = (technicians.data ?? []) as readonly TechnicianRow[]
  const failed = technicians.isError ? technicians.error : floor.error

  return (
    <section aria-labelledby="techboard-technicians" className="flex flex-col gap-3">
      <h2 id="techboard-technicians" className="m-0 text-base font-semibold text-heading">
        {t('Technicians')}
      </h2>
      <AbsentNote>
        {t('Shift presence, utilisation and billed-to-clocked efficiency are not shown here: they belong to the time clock and Technician KPIs.')}
      </AbsentNote>
      {failed ? (
        <Card>
          <ErrorState description={failed.message} onRetry={() => void (technicians.refetch(), floor.refetch())} />
        </Card>
      ) : technicians.isLoading || floor.isLoading ? (
        <Card>
          <Loading />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon="HardHat" title={t('No technicians yet')} description={t('Add technicians to assign work.')} />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows.map((tech, index) => {
            const jobs = tech._id ? onJob.get(tech._id) ?? [] : []
            const current = jobs[0]
            return (
              <li key={tech._id ?? `${tech.name}-${index}`}>
                <Card dense className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold text-heading">{tech.name ?? '—'}</p>
                    <p className="m-0 truncate text-xs text-muted">
                      {tech.specialty ? `${t(tech.specialty)} · ` : ''}
                      {current ? (
                        <Link to={jobLink(current)} className="text-link">
                          <MonoId id={current.id} /> · {t(railLabelFor(current.stage))}
                        </Link>
                      ) : complete ? (
                        t('No job on the floor')
                      ) : (
                        t('Not visible to you')
                      )}
                    </p>
                  </div>
                  {current ? (
                    <StatusChip tone="done">{t('On a job')}</StatusChip>
                  ) : complete ? (
                    <StatusChip tone="neutral">{t('Free')}</StatusChip>
                  ) : null}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function UnassignedQueue({ complete }: { complete: boolean }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const floor = useFloor()
  const [assigning, setAssigning] = useState<JobRow | null>(null)
  const mayAssign = can('jobcards', 'e')

  /* `null` from the server, not merely absent — see the module note. */
  const known = floor.jobs.filter((job) => 'assignedTechId' in job)
  const waiting = known.filter((job) => job.assignedTechId === null)

  return (
    <section aria-labelledby="techboard-unassigned" className="flex flex-col gap-3">
      <h2 id="techboard-unassigned" className="m-0 text-base font-semibold text-heading">
        {t('Unassigned')}
        {complete && known.length > 0 ? <span className="ms-2 text-sm text-muted">{waiting.length}</span> : null}
      </h2>
      {floor.error ? (
        <Card>
          <ErrorState description={floor.error.message} onRetry={() => floor.refetch()} />
        </Card>
      ) : floor.isLoading ? (
        <Card>
          <Loading />
        </Card>
      ) : !complete || (known.length === 0 && floor.jobs.length > 0) ? (
        <AbsentNote>{t('Unassigned job cards can be listed only with the whole floor in view, so none is listed here.')}</AbsentNote>
      ) : waiting.length === 0 ? (
        <Card>
          <EmptyState icon="CheckCircle" title={t('Every job on the floor has a technician')} />
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {waiting.map((job) => (
            <li key={job._id ?? job.id}>
              <Card dense className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="m-0 truncate text-sm font-semibold text-heading">{job.cust}</p>
                  <p className="m-0 truncate text-xs text-muted">
                    {job.veh} · <MonoId id={job.id} /> · {t(railLabelFor(job.stage))}
                  </p>
                </div>
                {mayAssign ? (
                  <Button size="sm" onClick={() => setAssigning(job)}>
                    <Icon name="UserPlus" size={13} />
                    {t('Assign')}
                  </Button>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal open={assigning !== null} onClose={() => setAssigning(null)} title="Assign Technician" icon="UserPlus">
        {assigning ? <AssignTechnicianControl job={assigning} /> : null}
      </Modal>
    </section>
  )
}
