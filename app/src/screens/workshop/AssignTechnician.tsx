import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isOwnWorkScope } from '@contract'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import { queryKeys, type RowOf } from '@/data/useCollection'
import { useServerSearch } from '@/data/useServerSearch'
import { offerKey } from './AssignmentOffer'
import {
  assignJob,
  fetchExpectedDuration,
  isRefusal,
  transitionFailureMessage,
  type JobExpectedDuration,
} from './api'
import type { JobRow } from './stages'

/** "Assign a technician" on the job card.
 *
 *  `POST /jobs/:id/assign` takes the technician and, optionally, the expected
 *  duration (CC-02). Two server gates sit in front of it: `jobcards:e`, and the
 *  garage's own list of roles allowed to assign (D-094). The control mirrors
 *  both so a role that would be refused never sees a button — `can()` for the
 *  first, `mayAssign` from `GET /jobs/:id/expected-duration` for the second —
 *  and the server re-checks both, so a refusal that still arrives (a changed
 *  list, a job edited meanwhile) is shown in the server's own words.
 *
 *  **Technicians** are searched on the server (`q`, `pageSize`), not taken from
 *  page 1 of 25: a garage with more technicians than that can still reach every
 *  one by typing part of the name or specialty.
 *
 *  **Duration.** Prefilled from the advice only while the card has no duration
 *  of its own. It is sent only when the field holds a number: left empty, the
 *  server keeps an existing duration or applies the garage's auto-fill rule. A
 *  number equal to the advice is sent with the advice's source (`standard` or
 *  `suggested`); anything else the user typed is `manual`. */

type TechnicianRow = RowOf<'technicians'> & { _id?: string }

const MIN_MINUTES = 1
const MAX_MINUTES = 1440

const adviceKey = (jobRef: string) => ['job-expected-duration', jobRef]

export function AssignTechnicianControl({
  job,
  currentName,
  headingLevel = 3,
  statusOf,
  onAssigned,
}: {
  job: Pick<JobRow, '_id' | 'id' | 'expectedMinutes' | 'assignedTechId'>
  /** The assigned technician's name, when the card has already resolved it. */
  currentName?: string
  /** 2 where the page has no section heading above this one. */
  headingLevel?: 2 | 3
  /** What a technician is doing now, already translated, for a caller that
   *  knows it. Shown beside the name in the list. */
  statusOf?: (technicianId: string) => string | undefined
  /** Called with the technician's name once the server accepted. */
  onAssigned?: (name: string) => void
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const { t } = usePreferences()
  const { can, roleMeta } = useSession()
  const client = useQueryClient()
  const searchId = useId()
  const pickId = useId()
  const minutesId = useId()
  const jobRef = job._id ?? job.id
  const allowed = isLive && can('jobcards', 'e') && !isOwnWorkScope(roleMeta.scope)

  const advice = useQuery({
    queryKey: adviceKey(jobRef),
    queryFn: () => fetchExpectedDuration(jobRef),
    enabled: allowed,
  })

  const [term, setTerm] = useState('')
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null)
  const [minutes, setMinutes] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ message: string; refused: boolean } | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const search = useServerSearch('technicians', term, { limit: 50 })

  const prefill =
    job.expectedMinutes == null && advice.data?.prefill != null ? String(advice.data.prefill) : ''
  const minutesText = minutes ?? prefill
  const parsedMinutes = minutesText.trim() === '' ? null : Number(minutesText)
  const minutesInvalid =
    parsedMinutes !== null &&
    (!Number.isInteger(parsedMinutes) || parsedMinutes < MIN_MINUTES || parsedMinutes > MAX_MINUTES)

  const expected = (): JobExpectedDuration | undefined => {
    if (parsedMinutes === null || minutesInvalid) return undefined
    const advised = advice.data
    const source =
      advised && advised.prefill === parsedMinutes && advised.prefillSource
        ? advised.prefillSource
        : 'manual'
    return { minutes: parsedMinutes, source }
  }

  const assign = useMutation({
    mutationFn: (input: { techId: string; name: string }) =>
      assignJob(jobRef, input.techId, expected()),
    onSuccess: async (_row, input) => {
      setFailure(null)
      setPicked(null)
      setMinutes(null)
      setDone(input.name)
      onAssigned?.(input.name)
      await Promise.all([
        client.invalidateQueries({ queryKey: queryKeys.all('jobs') }),
        client.invalidateQueries({ queryKey: queryKeys.all('technicians') }),
        client.invalidateQueries({ queryKey: offerKey(jobRef) }),
        client.invalidateQueries({ queryKey: adviceKey(jobRef) }),
      ])
    },
    onError: (cause: unknown) => {
      setDone(null)
      setFailure({
        message: transitionFailureMessage(cause, t('The technician could not be assigned.')),
        refused: isRefusal(cause),
      })
    },
  })

  if (!allowed) return null
  if (advice.isLoading) return <Loading inline label="Loading assignment..." />
  if (advice.data && !advice.data.mayAssign) return null

  const rows = search.rows as readonly TechnicianRow[]
  const options = rows.filter((row) => row._id)
  const currentId = job.assignedTechId ?? null
  const sameAsCurrent = picked !== null && picked.id === currentId

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-inset p-4">
      <div className="flex items-center gap-1.5">
        <Icon name="UserPlus" size={16} className="text-blue-ink" />
        <Heading className="m-0 text-sm font-bold text-heading">
          {t(currentId ? 'Reassign technician' : 'Assign technician')}
        </Heading>
      </div>

      <p className="m-0 text-xs text-muted">
        {currentId
          ? `${t('Assigned now')}: ${currentName ?? t('Loading assignment...')}`
          : t('No technician assigned yet')}
      </p>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={searchId} className="text-xs font-semibold text-heading">
          {t('Find a technician')}
        </label>
        <Input
          id={searchId}
          inputSize="sm"
          icon="Search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t('Name or specialty')}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={pickId} className="text-xs font-semibold text-heading">
          {t('Technician')}
        </label>
        {search.isError ? (
          <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
            <Icon name="CloudOff" size={14} />
            {t('The technicians could not be loaded.')}
          </p>
        ) : (
          <Select
            id={pickId}
            size="md"
            value={picked?.id ?? ''}
            onChange={(event) => {
              const chosen = options.find((row) => row._id === event.target.value)
              setPicked(chosen && chosen._id ? { id: chosen._id, name: chosen.name } : null)
              setDone(null)
            }}
          >
            <option value="">{t('Choose a technician')}</option>
            {picked && !options.some((row) => row._id === picked.id) ? (
              <option value={picked.id}>{picked.name}</option>
            ) : null}
            {options.map((row) => (
              <option key={row._id} value={row._id}>
                {[row.name, row.specialty ? t(row.specialty) : null, statusOf?.(row._id!)]
                  .filter(Boolean)
                  .join(' · ')}
              </option>
            ))}
          </Select>
        )}
        {search.searching ? (
          <span className="text-xs text-muted">{t('Searching...')}</span>
        ) : options.length === 0 && !search.isError ? (
          <span className="text-xs text-muted">{t('No technicians match.')}</span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={minutesId} className="text-xs font-semibold text-heading">
          {t('Expected duration (minutes)')}
        </label>
        <Input
          id={minutesId}
          inputSize="sm"
          type="number"
          inputMode="numeric"
          min={MIN_MINUTES}
          max={MAX_MINUTES}
          dir="ltr"
          value={minutesText}
          invalid={minutesInvalid}
          onChange={(event) => setMinutes(event.target.value)}
        />
        <span className="text-xs text-muted">
          {minutesInvalid
            ? t('Enter whole minutes between 1 and 1440.')
            : job.expectedMinutes != null
              ? `${t('Current expected duration')}: ${job.expectedMinutes}. ${t('Leave empty to keep it.')}`
              : t('Optional. Leave empty and the garage rule decides.')}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Secondary: it lives inside the job card, whose one orange primary
            is the next stage (master §1.3). */}
        <Button
          size="sm"
          variant="secondary"
          disabled={!picked || sameAsCurrent || minutesInvalid || assign.isPending}
          onClick={() => picked && assign.mutate({ techId: picked.id, name: picked.name })}
        >
          <Icon name="UserCheck" size={14} />
          {t(assign.isPending ? 'Assigning...' : 'Assign')}
        </Button>
        {sameAsCurrent ? (
          <span className="text-xs text-muted">{t('Already assigned to this technician.')}</span>
        ) : null}
      </div>

      {done ? (
        <p role="status" className="m-0 flex items-start gap-1.5 text-xs text-blue-ink">
          <Icon name="CheckCircle" size={14} />
          {`${t('Offered to')} ${done}`}
        </p>
      ) : null}

      {failure ? (
        <p role="alert" className="m-0 flex items-start gap-1.5 text-xs text-orange-ink">
          <Icon name={failure.refused ? 'ShieldAlert' : 'CloudOff'} size={14} />
          {failure.message}
        </p>
      ) : null}
    </div>
  )
}
