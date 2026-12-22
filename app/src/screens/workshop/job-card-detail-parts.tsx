import type { ReactNode } from 'react'
import type { JobPartRequestRow } from '@contract'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Money, SummaryRow } from '@/components/ui/Money'
import { Avatar } from '@/components/ui/Avatar'
import { Badge, PriorityBadge, ServiceBadge, StatusBadge } from '@/components/ui/Badge'
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { EmptyState, Loading } from '@/components/ui/States'
import { Attachments, type AttachmentFile } from '@/components/ui/Attachments'
import { usePreferences } from '@/providers/PreferencesProvider'
import { MAX_PAGE_SIZE, useCollection, type RowOf } from '@/data/useCollection'
import { history, type EntityHistory, type InspectionMediaRow } from '@/data/repository'
import { type JobWorkLine } from './api'
import { IssuedPartRows } from './issued-parts'
import { CloseJobCardButton } from './CloseJobCard'
import { AUDIT_ACTION, railIndexFor, railLabelFor, stageScreenFor, type JobRow } from './stages'
import { StageSegments } from './stage-chrome'

/** The parts `JobCardDetail` is assembled from — the board's hero, its work
 *  list, its callouts and its sidebar cards.
 *
 *  Split out of the screen because `check-ux-ratchet` holds
 *  `sourceFilesOver1000Loc` at zero and the two compositions plus their panels
 *  came to 1,097 lines in one file. The screen keeps the data resolution and
 *  the two layouts; everything either layout renders lives here, so the phone
 *  and the desktop cannot drift apart on what a panel says.
 *
 *  Every deviation from the artboards is documented on the part that deviates,
 *  and the whole list is in `project-control/design-port/WAVE-0.md`.
 */

export function HeroCard({
  job,
  vehicle,
  technician,
  action,
}: {
  job: JobRow
  vehicle?: VehicleRow
  technician?: TechnicianRow
  action: ReactNode
}) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 dir="ltr" className="m-0 font-mono text-[28px] font-semibold leading-9 text-heading">
              {job.id}
            </h1>
            <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />
            <PriorityBadge value={job.pr} label={`${t(job.pr)} ${t('Priority')}`} />
            {/* Not on the board, which has no room for it beside two chips —
                but the service is what the card is *for*, and it was on the
                screen before the reskin. */}
            <ServiceBadge value={job.svc} label={t(job.svc.replace(/_/g, ' '))} />
          </div>
          <span className="text-copy text-muted">
            {job.veh} · {job.cust}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">{action}</div>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-4 border-t border-border pt-5 sm:grid-cols-3 lg:grid-cols-6">
        <Figure label={t('Plate')} value={vehicle?.plate} code />
        <Figure label="VIN" value={vehicle?.vin} code className="lg:col-span-2" />
        <Figure
          label={t('Odometer')}
          value={
            job.odometerKm !== null && job.odometerKm !== undefined
              ? formatKm(job.odometerKm)
              : vehicle?.mileage
          }
          code
        />
        {/* The board pairs the technician with a bay. There is no bay column,
            so the cell carries the technician's specialty, which the record
            really holds, instead of a number nobody stored. */}
        <Figure label={t('Technician')} value={technician?.name} hint={technician?.specialty} />
        <ExpectedDone job={job} />
      </dl>
    </Card>
  )
}

/** The board's "Promised" cell, renamed to the field it actually renders.
 *
 *  CC-08's `etaAt` is a finish estimate the job-timer routes derive from
 *  `expectedMinutes`; it is not a delivery promise given to a customer, and
 *  labelling it as one would be the same error as showing a creation date as a
 *  delivery date. While `etaPaused` the work is stopped and the server states
 *  no estimate, so the cell says so rather than showing the last one it had. */
export function ExpectedDone({ job }: { job: JobRow }) {
  const { t, language } = usePreferences()

  let value: string
  if (job.etaPaused) value = t('Paused')
  else if (job.etaAt) value = formatDate(job.etaAt, language, SHORT_STAMP)
  else value = t('No estimate yet')

  return (
    <div className="min-w-0">
      <dt className="text-caption text-muted">{t('Expected done')}</dt>
      <dd
        className={cn(
          'm-0 mt-1 truncate text-label font-semibold',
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
}: {
  label: string
  value?: string | null
  hint?: string | null
  code?: boolean
  className?: string
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-caption text-muted">{label}</dt>
      <dd
        dir={code ? 'ltr' : undefined}
        className={cn(
          'm-0 mt-1 truncate font-semibold text-heading',
          code ? 'font-mono text-label' : 'text-label'
        )}
      >
        {value || NOT_RECORDED}
      </dd>
      {hint ? <dd className="m-0 truncate text-caption text-muted">{hint}</dd> : null}
    </div>
  )
}


/** The phone's stage display: the board's six-segment bar with the stage named
 *  beside it in words.
 *
 *  The bar is `aria-hidden` and the sentence carries the meaning, which is the
 *  board's own arrangement and the better one — six coloured bars are nothing
 *  to a screen reader, and "Repair · stage 4 of 6" is the whole fact. */
export function MobileStageBar({ job }: { job: JobRow }) {
  const { t } = usePreferences()
  const index = railIndexFor(job.stage)

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-label font-semibold text-heading">
          {t(railLabelFor(job.stage))}{' '}
          <span className="font-normal text-muted">
            · {t('Progress')} <span dir="ltr">{index + 1}</span>/
            <span dir="ltr">{WORKSHOP_STAGES.length}</span>
          </span>
        </span>
        <StatusBadge value={job.st} label={t(job.st.replace(/_/g, ' '))} />
      </div>
      <StageSegments index={index} />
    </>
  )
}


/* ------------------------------------------------------------------ panels */

/** Where the card goes from here: the stage screen that holds this stage's
 *  work, opened on this card. The move itself happens there, through the
 *  server, so nothing on this screen changes the stage. Past delivery there is
 *  no stage screen: an invoiced card opens its invoice, and a closed one says
 *  it is closed.
 *
 *  This is the board's primary action, and it sits where the board puts it —
 *  the hero on desktop, the action bar on the phone. The label is the stage's
 *  own (`STAGE_SCREEN`), so at repair it reads "Hand over to quality check"
 *  rather than the board's fixed "Send to QC", and it stays right at the five
 *  other stages too. */
export function StageAction({
  job,
  invoice,
  mobile,
}: {
  job: JobRow
  invoice?: InvoiceRow
  mobile?: boolean
}) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const step = stageScreenFor(job)

  if (step) {
    return (
      <Button size={mobile ? 'lg' : 'md'} onClick={() => navigate(step.href)}>
        {t(step.action)}
        <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
      </Button>
    )
  }

  if (job.stage === 'invoiced') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {invoice ? (
          <Button
            variant="outline"
            size={mobile ? 'lg' : 'md'}
            onClick={() => navigate(`/invoice-detail?id=${encodeURIComponent(invoice.id)}`)}
          >
            <Icon name="Receipt" size={16} />
            {t('Open the invoice')}
          </Button>
        ) : (
          <p className="m-0 text-label text-muted">{t('This job card has been invoiced.')}</p>
        )}
        <CloseJobCardButton job={job} />
      </div>
    )
  }

  return (
    <p className="m-0 text-label text-muted">
      {t(job.stage === 'closed' ? 'This job card is closed.' : 'This job card has been invoiced.')}
    </p>
  )
}

/** The board's work-items list: the approved lines of this card's estimates,
 *  with how many are done.
 *
 *  No hours column — `jobWorkLine` carries no duration. Two states, not the
 *  board's three, because `done` is a boolean and those are the two the data
 *  distinguishes. Read-only here: the technician's repair panel owns the
 *  toggle, and it is the screen the stage action leads to. */
export function WorkItemsPanel({ rows, loading }: { rows: readonly JobWorkLine[]; loading: boolean }) {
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

      {loading ? (
        <Loading inline label="Loading job card..." />
      ) : rows.length === 0 ? (
        /* Title only. The description this wants ("work items appear once an
           estimate is approved") has no Arabic in any of the five
           dictionaries, and `check-i18n` fails an uncovered `t()` key — so
           rather than author a translation by guess, the covered title carries
           it. */
        <EmptyState icon="Wrench" title={t('Nothing here yet')} />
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
      )}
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

/** The board's "Suggestion only" callout — work found but not yet offered.
 *
 *  A finding whose `estimateLineId` is null is on nobody's estimate, so it is
 *  a proposal and not approved work; that is precisely the distinction the
 *  board's wording makes. "Add to estimate" opens this card's estimate screen,
 *  where the line is actually added and the customer actually approves it. */
export function SuggestionCallout({ finding, job }: { finding: FindingRow; job: JobRow }) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const item = (rtl ? finding.itemAr : finding.item) || finding.item
  const note = finding.customerNote ?? finding.internalNote

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-blue-tint-border bg-blue-tint p-5 text-salis-blue-ink">
      <div className="flex items-center gap-2">
        <Icon name="Sparkles" size={18} />
        <span className="text-label font-semibold">{t('Suggestion only')}</span>
      </div>
      <p className="m-0 text-copy">
        {item}
        {note ? ` — ${note}` : ''}
      </p>
      <div>
        <Button
          variant="outline"
          size="md"
          onClick={() => navigate(`/workshop-estimate?id=${encodeURIComponent(job.id)}`)}
        >
          {t('Add to estimate')}
        </Button>
      </div>
    </section>
  )
}

/** The board's technician-notes card, filled with the notes that exist.
 *
 *  There is no job-card note table and no endpoint, so the board's write box
 *  is absent rather than wired to nothing. What a technician does record is a
 *  note against a work line as they complete it — `note`, `doneBy`, `doneAt`
 *  on `jobWorkLine` — and that is a real note with a real author and a real
 *  time, so it is what fills the card. The free-form note is owed. */
export function TechnicianNotesPanel({
  rows,
  loading,
}: {
  rows: readonly JobWorkLine[]
  loading: boolean
}) {
  const { t, language } = usePreferences()
  const noted = rows.filter((row) => row.note)

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Technician notes')}</h2>
      {loading ? (
        <Loading inline label="Loading job card..." />
      ) : noted.length === 0 ? (
        <EmptyState icon="MessageSquare" title={t('No notes yet')} />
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
      )}
    </Card>
  )
}

/** The board's customer card: who, their number, and where the estimate stands.
 *
 *  The approval chip is the real `approved` status on an estimate linked to
 *  this card. The board's "via WhatsApp 11:42 AM" under it is not rendered —
 *  inbound messaging does not exist, so neither the channel nor the time of a
 *  customer's reply is recorded (WAVE-0, G-18). */
export function CustomerCard({
  job,
  customer,
  estimate,
  hideContact,
}: {
  job: JobRow
  customer?: CustomerRow
  estimate?: EstimateRow
  hideContact: boolean
}) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Customer')}</h2>
      <div className="flex items-center gap-3">
        <Avatar name={job.cust} size={40} />
        <span className="min-w-0 truncate text-copy font-semibold text-heading">{job.cust}</span>
      </div>

      {hideContact ? (
        <p className="m-0 text-label text-muted" title={t('Hidden for your role')}>
          {NOT_RECORDED}
        </p>
      ) : customer?.phone ? (
        <a
          href={`tel:${customer.phone.replace(/\s/g, '')}`}
          dir="ltr"
          className="font-mono text-label font-semibold"
        >
          {customer.phone}
        </a>
      ) : (
        <p className="m-0 text-label text-muted">{NOT_RECORDED}</p>
      )}

      {estimate ? (
        <span className="self-start">
          <Badge background="var(--tint-blue)" color="" strong>
            {t('Estimate approved')}
          </Badge>
        </span>
      ) : null}
    </Card>
  )
}

/** The money, exactly as the server computed it.
 *
 *  The board splits the total into parts and labour. Deriving that split in
 *  the browser would be a frontend financial calculation, which Part 5b forbids
 *  — `invoices` exposes subtotal, tax and total, so those are the three rows. */
export function TotalsCard({ invoice }: { invoice?: InvoiceRow }) {
  const { t } = usePreferences()

  if (!invoice) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="Receipt"
          title={t('Not invoiced yet')}
          description={t('Totals appear once this job card is invoiced.')}
        />
      </Card>
    )
  }

  return (
    <Card className="flex flex-col gap-2.5 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Totals')}</h2>
      <SummaryRow label={t('Subtotal')} halalas={invoice.subtotalHalalas} />
      <SummaryRow label={t('VAT (15%)')} halalas={invoice.taxHalalas} />
      <div className="h-px bg-border" />
      <div className="flex items-center justify-between gap-3 pt-0.5 text-[16px] font-semibold text-heading">
        <span>{t('Grand Total')}</span>
        <Money sar={halalas(invoice.totalHalalas)} className="font-semibold" />
      </div>
      <p className="m-0 text-caption text-muted">
        {t('Invoice')} <span dir="ltr" className="font-mono">{invoice.id}</span> ·{' '}
        {t(invoice.status)}
      </p>
    </Card>
  )
}

/** The board's activity timeline — the card's real audit trail.
 *
 *  `history.job()` is a server computation over the audit log and carries what
 *  the board draws: the action, who did it, their role, when, and the reason
 *  they gave. The verbs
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
 *  Owed either way: the board's "Repair started" and "Inspection completed"
 *  read as stage moves, which the trail records as `transition` rows without
 *  naming the stage moved to. */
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
      const verb = t(AUDIT_ACTION[entry.action] ?? entry.action)
      events.push({
        key: entry.id,
        label: entry.reason ? `${verb} — ${entry.reason}` : verb,
        at: entry.at ?? '',
        who: entry.actorRole ? t(entry.actorRole) : t('System'),
      })
    }
  } else {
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

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Activity')}</h2>
      {events.length === 0 ? (
        <EmptyState
          icon="Clock"
          title={t('No activity yet')}
          description={
            history === null
              ? t('Who moved this job card and why is read from the live API; this build has none.')
              : t('No recorded activity on this job card yet.')
          }
        />
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {events.map((event, position) => (
            <li key={event.key} className="flex gap-3">
              <span className="flex flex-col items-center">
                <span className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-salis-blue" />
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
      )}
    </Card>
  )
}

/** The parts this card consumed: the requests the storekeeper issued to the
 *  workshop for it.
 *
 *  Not the invoice's lines. An invoice line is what was *billed* — it may
 *  carry a markup and it may sit on another job — while an issued part
 *  request is what the workshop was handed. No price either: a part request
 *  carries none, and what the job was billed is on the invoice. */
export function PartsPanel({
  parts,
  loading,
}: {
  parts: readonly JobPartRequestRow[]
  loading: boolean
}) {
  const { t } = usePreferences()

  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Parts')}</h2>
      {loading ? (
        <Loading inline label="Loading parts..." />
      ) : parts.length === 0 ? (
        <EmptyState
          icon="Package"
          title={t('No parts recorded')}
          description={t('Parts appear here once they are issued to this job card.')}
        />
      ) : (
        <IssuedPartRows rows={parts} />
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ pieces */

/** Halalas on the wire, SAR at the boundary — never the other way round. */
export function halalas(value: number | undefined): number {
  return (value ?? 0) / 100
}

export const NOT_RECORDED = '—'

/** `42180` → `42,180 km` — the same shape the vehicle record's `mileage` string
 *  already has, so the two readings sit in the same cell without a seam. */
export function formatKm(value: number): string {
  return `${value.toLocaleString('en-US')} km`
}

/* In the reader's language. The server's own `dateUS` strings reach Arabic
 * through `t()`, which re-renders them the same way, so one record still reads
 * one way whichever endpoint served it. */
const SHORT_STAMP: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }

/** The card's own inspection evidence: the photos and videos recorded at
 *  check-in and inspection, read from the card's media rows.
 *
 *  This panel lived on the retired `JobDetail` screen and moved here when
 *  that screen was deleted (4.1.3). The screen is gone; the evidence is not —
 *  a photo taken at inspection is the card's record of what was found, and
 *  the W7 live spec asserts on it here, on `/job-card-detail`.
 *
 *  The rows are the card's own, filtered server-side by the job card id. An
 *  empty list is a fact about the card, not a hole in the screen, so it says
 *  so rather than pretending a file is missing.
 */
export function EvidencePanel({ jobCardId }: { jobCardId?: string }) {
  const { t } = usePreferences()
  const media = useCollection(
    'inspectionMedia',
    { filter: { jobCardId: jobCardId ?? '' }, pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(jobCardId) },
  )

  const files: AttachmentFile[] = ((media.data ?? []) as readonly InspectionMediaRow[]).map((row, index) => ({
    id: row._id ?? `${row.url}-${index}`,
    name: `${t(row.kind === 'video' ? 'Video' : 'Photo')} · ${t(row.stage === 'after' ? 'After' : 'Before')}`,
    size: `${Math.max(1, Math.round(row.sizeBytes / 1024))} KB`,
    type: row.kind === 'video' ? 'Document' : 'Image',
  }))

  if (files.length === 0) {
    return (
      <Card padded>
        <EmptyState
          icon="Image"
          title={t('Inspection evidence')}
          description={t('No photos or videos were recorded at check-in or inspection.')}
        />
      </Card>
    )
  }

  return <Attachments files={files} title={t('Inspection evidence')} />
}

/* ------------------------------------------------------------------- types */

export interface SharedProps {
  job: JobRow
  customer?: CustomerRow
  vehicle?: VehicleRow
  technician?: TechnicianRow
  invoice?: InvoiceRow
  estimate?: EstimateRow
  suggestions: readonly FindingRow[]
  lines: readonly LineRow[]
  linesLoading: boolean
  workLines: readonly JobWorkLine[]
  workLinesLoading: boolean
  hideContact: boolean
}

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

