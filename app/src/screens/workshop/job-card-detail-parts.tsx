import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Panel } from '@/components/ui/FieldGrid'
import { Avatar } from '@/components/ui/Avatar'
import { StatusBadge } from '@/components/ui/Badge'
import { useBiLabel } from '@/components/ui/BiLabel'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { type RowOf } from '@/data/useCollection'
import { history, type EntityHistory, type HistoryEntry } from '@/data/repository'
import { type JobWorkLine } from './api'
import { PanelNoAccess, isAccessRefusal } from './job-card-access'
import { SignatureRecord } from './SignatureRecord'
import { AUDIT_ACTION, isJobStage, railLabelFor, type JobRow } from './stages'

/** The parts `JobCardDetail` is assembled from — the hero's figures, the work
 *  list, the suggestion callout, the notes, the customer and the activity. The
 *  money panels are in `job-card-money.tsx`.
 *
 *  The screen keeps the data resolution and the two layouts; what both layouts
 *  render lives here, so the phone and the desktop cannot drift apart on what
 *  a panel says.
 *
 *  Every deviation from the artboards is documented on the part that deviates,
 *  and the whole list is in `project-control/design-port/WAVE-0.md`.
 */

/** The board's "Promised" cell. The time the customer was told, when somebody
 *  told them one; otherwise the computed estimate, under its own name.
 *
 *  CC-08's `etaAt` is a finish estimate the job-timer routes derive from
 *  `expectedMinutes`; it is not a delivery promise given to a customer, and
 *  labelling it as one would be the same error as showing a creation date as a
 *  delivery date. While `etaPaused` the work is stopped and the server states
 *  no estimate, so the cell says so rather than showing the last one it had. */
export function ExpectedDone({ job }: { job: JobRow }) {
  const { t, language } = usePreferences()

  if (job.promisedAt) {
    return <Figure label={t('Promised time')} value={formatDate(job.promisedAt, language, SHORT_STAMP)} valueClassName="text-salis-orange-ink" />
  }

  let value: string
  if (job.etaPaused) value = t('Paused')
  else if (job.etaAt) value = formatDate(job.etaAt, language, SHORT_STAMP)
  else value = t('No estimate yet')

  return (
    <div className="min-w-0">
      <dt className="text-caption text-muted">{t('Expected done')}</dt>
      <dd
        className={cn(
          'm-0 mt-1 truncate text-sm font-semibold',
          job.etaAt && !job.etaPaused ? 'text-salis-orange-ink' : 'text-muted'
        )}
      >
        {value}
      </dd>
    </div>
  )
}

/** One cell of the hero's `dl`. An absent value is an em dash, never a guess. */
export function Figure({
  label,
  value,
  hint,
  code,
  className,
  valueClassName = 'text-heading',
}: {
  label: string
  value?: string | null
  hint?: string | null
  code?: boolean
  className?: string
  valueClassName?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-caption text-muted">{label}</dt>
      <dd
        dir={code ? 'ltr' : undefined}
        className={cn(
          /* `text-sm`, not `text-label`: `cn` reads the custom size as a
           * colour and drops `valueClassName`. Fitted to its text, so a code
           * pinned LTR still starts at the reading edge in Arabic. */
          'm-0 mt-1 w-fit max-w-full truncate text-sm font-semibold',
          valueClassName,
          code && 'font-mono'
        )}
      >
        {value || NOT_RECORDED}
      </dd>
      {hint ? <dd className="m-0 truncate text-caption text-muted">{hint}</dd> : null}
    </div>
  )
}


/** A read behind a panel that failed. Never shown as an empty panel: "nothing
 *  recorded" is a fact about the job card that a failed read has not
 *  established. */
export interface PanelRead {
  loading: boolean
  /** The role may not read what backs this panel. */
  denied?: boolean
  /** The read failed for another reason; `retry` asks again. */
  failure?: { message?: string; retry: () => void } | null
}

/** What a panel shows while its read has no answer, or null once it has one. */
export function panelState({ loading, denied, failure }: PanelRead): ReactNode {
  if (denied) return <PanelNoAccess />
  if (failure) return <ErrorState description={failure.message} onRetry={failure.retry} />
  if (loading) return <Loading inline label="Loading job card..." />
  return null
}

/** The board's work-items list: the approved lines of this card's estimates,
 *  with how many are done.
 *
 *  No hours column — `jobWorkLine` carries no duration. Two states, not the
 *  board's three, because `done` is a boolean and those are the two the data
 *  distinguishes. Read-only here: the technician's repair panel owns the
 *  toggle, and it is the screen the stage action leads to. */
export function WorkItemsPanel({ rows, read }: { rows: readonly JobWorkLine[]; read: PanelRead }) {
  const { t } = usePreferences()
  const done = rows.filter((row) => row.done).length

  return (
    <Card className="flex flex-col gap-3 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 font-display text-title-md text-heading">{t('Work items')}</h2>
        {rows.length > 0 ? (
          <span className="text-label text-muted">
            <span dir="ltr">{done}</span> {t('of')} <span dir="ltr">{rows.length}</span>{' '}
            {t('done')}
          </span>
        ) : null}
      </div>

      {panelState(read) ?? (rows.length === 0 ? (
        <EmptyState
          icon="Wrench"
          title={t('No work items yet')}
          description={t('Work items appear once an estimate for this job card is approved.')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => (
            <li
              key={row.lineId}
              className="flex items-center gap-4 border-t border-border py-3.5 first:border-t-0"
            >
              <span
                className={cn(
                  'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg',
                  row.done ? 'bg-blue-tint text-salis-blue-ink' : 'bg-chip text-muted'
                )}
              >
                <Icon name={row.done ? 'Check' : 'Wrench'} size={18} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <WorkLineLabel row={row} />
              </span>
              <StatusBadge
                value={row.done ? 'completed' : 'pending'}
                label={t(row.done ? 'Done' : 'Not started')}
              />
            </li>
          ))}
        </ul>
      ))}
    </Card>
  )
}

/** A line's description in the reader's language, with the other reading under
 *  it — the two-line treatment the board gives every item.
 *
 *  `description` and `descriptionAr` are record data off the estimate, not
 *  dictionary keys, so neither goes through `t()`. A line with only one of the
 *  two renders one line rather than repeating itself. */
export function WorkLineLabel({ row }: { row: JobWorkLine }) {
  const { rtl } = usePreferences()
  const primary = (rtl ? row.descriptionAr : row.description) || row.description
  const secondary = rtl ? row.description : row.descriptionAr

  return (
    <>
      <span className="truncate text-copy font-semibold text-heading">{primary}</span>
      {secondary && secondary !== primary ? (
        <span className="truncate text-caption text-muted">{secondary}</span>
      ) : null}
    </>
  )
}

/** The board's "Suggestion only" callout — work found at inspection that nobody
 *  has offered the customer yet.
 *
 *  A finding with no `estimateLineId` is on nobody's estimate, so it is a
 *  proposal and not approved work; that is the distinction the board's wording
 *  makes. One the supervisor ruled out (`supervisor_declined`, GL-06) is not a
 *  suggestion any more. "Add to estimate" opens this card's estimate screen,
 *  where the line is added and the customer approves it.
 *
 *  The board's "Dismiss" is not drawn: ruling a finding out is the
 *  supervisor's decision, with a written reason, and hiding it here for one
 *  reader would look like that decision without being it. */
export function SuggestionCallout({ findings, job }: { findings: readonly FindingRow[]; job: JobRow }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const title = useBiLabel('Suggestion only')
  if (findings.length === 0) return null

  return (
    <section
      aria-label={title.both}
      className="flex flex-col gap-3 rounded-xl border border-blue-tint-border bg-blue-tint p-5 text-salis-blue-ink"
    >
      <div className="flex items-center gap-2">
        <Icon name="Sparkles" size={18} />
        <span className="text-label font-semibold">{title.both}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {findings.map((finding, index) => {
          const item = (rtl ? finding.itemAr : finding.item) || finding.item
          const note = finding.customerNote ?? finding.internalNote
          return (
            <li key={finding._id ?? `${finding.item}-${index}`} className="text-copy">
              <span className="font-semibold">{item}</span>
              {note ? <span dir="auto">{` — ${note}`}</span> : null}
            </li>
          )
        })}
      </ul>
      {can('estimates', 'e') ? (
        <div>
          <Button
            variant="outline"
            size="md"
            onClick={() => navigate(`/workshop-estimate?id=${encodeURIComponent(job.id)}`)}
          >
            {t('Add to estimate')}
          </Button>
        </div>
      ) : null}
    </section>
  )
}

/** The findings the callout may show: marked for attention, on no estimate
 *  line, and not ruled out by the supervisor. */
export function openSuggestions(findings: readonly FindingRow[]): FindingRow[] {
  return findings.filter(
    (finding) =>
      finding.severity !== 'ok' && !finding.estimateLineId && finding.reviewStatus !== 'supervisor_declined',
  )
}

/** The board's technician-notes card, filled with the notes that exist.
 *
 *  There is no job-card note table and no endpoint, so the board's write box
 *  is absent rather than wired to nothing. What a technician does record is a
 *  note against a work line as they complete it — `note`, `doneBy`, `doneAt`
 *  on `jobWorkLine` — and that is a real note with a real author and a real
 *  time, so it is what fills the card. The free-form note is owed. */
export function TechnicianNotesPanel({ rows, read }: { rows: readonly JobWorkLine[]; read: PanelRead }) {
  const { t, language } = usePreferences()
  const noted = rows.filter((row) => row.note)

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Technician notes')}</h2>
      {panelState(read) ?? (noted.length === 0 ? (
        <EmptyState icon="MessageSquare" title={t('No notes yet')} description={t('A note a technician leaves on a work item appears here.')} />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {noted.map((row) => (
            <li key={row.lineId} className="flex gap-3 rounded-lg bg-inset p-3">
              <Avatar name={row.doneBy ?? '—'} size={32} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-label font-semibold text-heading">
                  {row.doneBy ?? NOT_RECORDED}
                  {row.doneAt ? (
                    <span className="font-normal text-muted">
                      {' · '}
                      {formatDate(row.doneAt, language, SHORT_STAMP)}
                    </span>
                  ) : null}
                </span>
                <span className="text-caption text-muted">
                  <WorkLineLabel row={row} />
                </span>
                <p className="m-0 text-label leading-6 text-body">{row.note}</p>
              </div>
            </li>
          ))}
        </ul>
      ))}
    </Card>
  )
}

/** Who the car belongs to, how to reach them, and where the estimate stands.
 *
 *  The approval is two facts the estimate keeps apart: `approved` is the
 *  workshop's status, and the signature under it — how the customer agreed,
 *  and when — is the customer's own. A card whose estimate was approved with
 *  no signature shows the first and nothing in place of the second. */
export function CustomerPanel({
  job,
  customer,
  vehicle,
  estimate,
  hideContact,
}: {
  job: JobRow
  customer?: CustomerRow
  vehicle?: VehicleRow
  estimate?: EstimateRow
  hideContact: boolean
}) {
  const { t, language } = usePreferences()
  const title = useBiLabel('Customer & Vehicle')
  const phone = customer?.phone
  const plate = job.plate ?? vehicle?.plate

  return (
    <Panel icon="User" title={title.both}>
      <div className="flex items-center gap-3 rounded-lg border border-border bg-inset p-3">
        <Avatar name={job.cust} size={40} />
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-bold text-heading">{job.cust}</p>
          {hideContact ? (
            <p className="m-0 mt-0.5 text-xs text-muted" title={t('Hidden for your role')}>
              {NOT_RECORDED}
            </p>
          ) : (
            <>
              {phone ? (
                <a
                  href={`tel:${phone.replace(/\s/g, '')}`}
                  dir="ltr"
                  className="inline-flex min-h-11 items-center font-mono text-sm font-semibold text-link"
                >
                  {phone}
                </a>
              ) : null}
              {customer?.email || !phone ? (
                <p className="m-0 mt-0.5 w-fit max-w-full truncate text-xs text-muted" dir="ltr">
                  {customer?.email || NOT_RECORDED}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>

      {estimate ? (
        <div className="flex flex-col items-start gap-1">
          <StatusChip tone="done">{t('Estimate approved')}</StatusChip>
          <SignatureRecord estimate={estimate} className="flex flex-col gap-0.5 text-xs" />
          {estimate.customerSignedAt ? (
            <p className="m-0 text-xs text-muted">{formatDate(estimate.customerSignedAt, language, SHORT_STAMP)}</p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <Cell label={t('Vehicle')} value={job.veh} />
        <Cell label={t('Plate')} value={plate ? <PlateTag plate={plate} /> : NOT_RECORDED} />
        {/* The card's own check-in reading first; the vehicle record's latest
            known mileage only for a card opened before the reading was taken. */}
        <Cell label={t('Odometer Reading')} value={odometerOf(job, vehicle) ?? NOT_RECORDED} code />
        <Cell label={t('VIN')} value={vehicle?.vin ?? NOT_RECORDED} code />
      </div>
    </Panel>
  )
}

/** The board's activity timeline — the card's real audit trail.
 *
 *  `history.job()` is a server computation over the audit log and carries what
 *  the board draws: the action, who did it, their role, when, and the reason
 *  they gave. `JobDetail` renders the same trail as a comment list; the verbs
 *  come from the shared `AUDIT_ACTION` so one audit row cannot read as two
 *  different events depending on which screen you opened.
 *
 *  **That seam is live-only and deliberately has no fixture** — the repository
 *  says a mocked history would be exactly the fake-completion it refuses — so
 *  `history` is `null` in a demo build. Rather than show an empty card there,
 *  this falls back to the stamps the record itself carries: when the card was
 *  opened, when the estimate was approved, and each work line's completion
 *  with who completed it. Both paths are events the server wrote; neither is
 *  synthesised from the row's current stage, which is what `VehicleDetail`
 *  does with its "service history" and what this deliberately does not.
 *
 *  A stage move names the stage it went to, from the row's own `after`. A
 *  trail that failed to load says so and offers a retry: falling back to the
 *  record's stamps there would pass off a partial history as the whole one. */
export function ActivityCard({
  job,
  rows,
  estimate,
}: {
  job: JobRow
  rows: readonly JobWorkLine[]
  estimate?: EstimateRow
}) {
  const { t, language } = usePreferences()
  const jobRef = job._id ?? job.id

  const trail = useQuery<EntityHistory>({
    queryKey: ['job-history', jobRef],
    queryFn: () => history!.job(jobRef),
    enabled: Boolean(jobRef) && Boolean(history),
    retry: false,
  })

  const events: { key: string; label: string; at: string; who?: string | null }[] = []
  if (history && trail.data) {
    for (const entry of trail.data.entries) {
      const stage = entry.action === 'transition' ? stageMovedTo(entry) : null
      const verb = `${t(AUDIT_ACTION[entry.action] ?? entry.action)}${stage ? `: ${t(stage)}` : ''}`
      events.push({
        key: entry.id,
        label: entry.reason ? `${verb} — ${entry.reason}` : verb,
        at: entry.at ?? '',
        who: entry.actorRole ? t(entry.actorRole) : t('System'),
      })
    }
  } else if (!history) {
    if (job._createdAt) {
      events.push({ key: 'received', label: t('Vehicle received'), at: job._createdAt })
    }
    if (estimate?._updatedAt) {
      events.push({
        key: 'approved',
        label: t('Estimate approved'),
        at: estimate._updatedAt,
        who: estimate.approvedBy,
      })
    }
    for (const row of rows) {
      if (row.done && row.doneAt) {
        events.push({
          key: `line-${row.lineId}`,
          label: `${row.description} — ${t('Completed')}`,
          at: row.doneAt,
          who: row.doneBy,
        })
      }
    }
  }
  events.sort((a, b) => b.at.localeCompare(a.at))
  const refused = isAccessRefusal(trail.error)
  const pending = panelState({
    loading: trail.isLoading,
    denied: refused,
    failure: trail.isError && !refused ? { message: trail.error.message, retry: () => void trail.refetch() } : null,
  })

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Activity')}</h2>
      {pending ?? (events.length === 0 ? (
        <EmptyState
          icon="Clock"
          title={t('No activity yet')}
          description={
            history === null
              ? t("Read from the workshop's server, which this build is not connected to, so nothing is shown.")
              : t('No recorded activity on this job card yet.')
          }
        />
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {events.map((event, position) => (
            <li key={event.key} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span className={cn('mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full', position === 0 ? 'bg-salis-orange' : 'bg-salis-blue')} />
                {position < events.length - 1 ? (
                  <span className="min-h-7 w-0.5 flex-1 bg-border" />
                ) : null}
              </span>
              <span className="flex min-w-0 flex-col pb-3">
                <span className="text-label font-semibold text-heading">{event.label}</span>
                <span className="text-caption text-muted">
                  {formatDate(event.at, language, SHORT_STAMP)}
                  {event.who ? ` · ${event.who}` : ''}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ))}
    </Card>
  )
}

/** The stage a `transition` row moved the card to, as the rail names it. */
function stageMovedTo(entry: HistoryEntry): string | null {
  const stage = (entry.after as { stage?: unknown } | null)?.stage
  if (!isJobStage(stage)) return null
  if (stage === 'invoiced') return 'Invoiced'
  return stage === 'closed' ? 'Closed' : railLabelFor(stage)
}

/* ------------------------------------------------------------------ pieces */

export const NOT_RECORDED = '—'

/** `42180` → `42,180 km` — the same shape the vehicle record's `mileage` string
 *  already has, so the two readings sit in the same cell without a seam. */
export function formatKm(value: number): string {
  return `${value.toLocaleString('en-US')} km`
}

/** The card's own check-in reading first, else the vehicle record's mileage. */
export function odometerOf(job: JobRow, vehicle?: VehicleRow): string | undefined {
  return job.odometerKm !== null && job.odometerKm !== undefined ? formatKm(job.odometerKm) : vehicle?.mileage
}

export function Cell({ label, value, code }: { label: string; value: ReactNode; code?: boolean }) {
  return (
    <div className="min-w-0">
      <span className="text-xs text-muted">{label}</span>
      <p
        dir={code ? 'ltr' : undefined}
        className={cn('m-0 mt-0.5 w-fit max-w-full truncate text-sm font-semibold text-heading', code && 'font-mono')}
      >
        {value}
      </p>
    </div>
  )
}

/* In the reader's language. The server's own `dateUS` strings reach Arabic
 * through `t()`, which re-renders them the same way, so one record still reads
 * one way whichever endpoint served it. */
const SHORT_STAMP: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }

/* ------------------------------------------------------------------- types */

/** `customers`/`vehicles`/`technicians`/`invoices` now carry the columns the
 *  design fixtures never had directly on `Repository` (F-020); `invoiceId` on
 *  a line is the one survivor here, since `invoiceLines` has no per-entity
 *  extras declared there yet. */
export type CustomerRow = RowOf<'customers'>
export type VehicleRow = RowOf<'vehicles'>
export type TechnicianRow = RowOf<'technicians'>
export type InvoiceRow = RowOf<'invoices'>
export type EstimateRow = RowOf<'estimates'>
export type FindingRow = RowOf<'inspectionFindings'>
export type LineRow = RowOf<'invoiceLines'> & { invoiceId?: string }
