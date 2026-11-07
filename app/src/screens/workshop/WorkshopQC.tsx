import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Money } from '@/components/ui/Money'
import { WorkflowStepper, WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useIsMobile } from '@/lib/useMediaQuery'
import { sodRuleFor } from '@/data/rbac'
import { history, isLive, RepositoryError, type EntityHistory } from '@/data/repository'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useEntity, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy, stageLabel } from './StageNotice'
import { StageSegments } from './stage-chrome'
import { railIndexFor } from './stages'
import { useJobStage } from './useJobStage'
import { fetchQcChecklist, recordQcResult, type QcChecklistItem } from './api'
import {
  AuditTrailPanel,
  ChecklistPanel,
  Count,
  MobileChecklist,
  NotesField,
  ReadinessChip,
  SodNotice,
  TechnicianPanel,
  type ChecklistProps,
  type QcPoint,
  type TechnicianRow,
} from './workshop-qc-parts'

/** The standard six, for a build with no API to ask. The server's list
 *  (`GET /workshop/qc-checklist`, D-220) is the one a live build checks — the
 *  garage's own, or these same six under the same keys.
 *
 *  THE BOARDS' SEVEN POINTS ARE NOT ADOPTED, ON PURPOSE. The server records a
 *  QC attempt against the garage's checklist by `key` and refuses any key not
 *  on it, so a list drawn from the boards would be refused on the first pass.
 *  A garage that wants the boards' points (warning lights, service reminder,
 *  old parts bagged) sets them in `workshop.qcChecklist`. */
const STANDARD_QC_CHECKS: readonly QcChecklistItem[] = [
  { key: 'repair_verified', label: 'Repair Verified' },
  { key: 'fluids_topped', label: 'Fluids Topped' },
  { key: 'test_drive', label: 'Test Drive' },
  { key: 'cleaned', label: 'Cleaned' },
  { key: 'final_inspection', label: 'Final Inspection' },
  { key: 'documents_ready', label: 'Documents Ready' },
]

/** What this screen does, in the SOD table's own words. */
const QC_ACTIVITY = 'Pass quality check'

type VehicleRow = RowOf<'vehicles'>
type LineRow = RowOf<'invoiceLines'> & { _id?: string }

/** Stage 5 — quality gate before the vehicle goes back to the customer.
 *
 *  Two moves live here, because the stage machine has two: a card at `repair`
 *  is handed to QC (`repair → qc`), and a card at `qc` is either passed
 *  (`qc → delivery`) or sent back (`qc → repair`). They are deliberately not
 *  one button. Whoever moves a card out of `repair` is claiming to have done
 *  the work, and that claim is exactly what the segregation-of-duties check
 *  reads back when someone tries to pass it — chaining both moves into one
 *  click would make every user fail their own QC. */
export function WorkshopQC() {
  const { t, rtl } = usePreferences()
  const { role, can, userName, roleLabel } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const stage = useJobStage()
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [notes, setNotes] = useState('')
  const [recording, setRecording] = useState(false)

  const job = stage.job
  const jobRef = job?._id ?? job?.id
  const technicianQuery = useEntity('technicians', job?.assignedTechId ?? undefined)
  const technician = job?.assignedTechId ? (technicianQuery.data as TechnicianRow | undefined) : undefined
  const invoices = useCollection('invoices', { filter: { jobCardId: job?._id ?? '' } })
  const invoice = invoices.data?.[0] as { _id?: string } | undefined
  const lines = useCollection('invoiceLines', { filter: { invoiceId: invoice?._id ?? '' } })

  /* The board's vehicle and plate, read the way `WorkshopInspection` and
   * `JobCardDetail` read them: the plate belongs to the vehicle record, matched
   * exactly on the card's customer and vehicle, and is absent when the lookup
   * does not answer. */
  const byCustomer = { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE }
  const vehicles = useCollection('vehicles', byCustomer, { enabled: Boolean(job?.cust) })
  const plate = (vehicles.data as readonly VehicleRow[] | undefined)?.find(
    (row) => row.make === job?.veh && row.owner === job?.cust
  )?.plate

  const checklist = useQuery({
    queryKey: ['workshop', 'qc-checklist'],
    queryFn: fetchQcChecklist,
    enabled: isLive,
  })
  /* A failed read does not fall back to the standard six: a garage with its
   * own list would then be shown points the server refuses. */
  const qcItems = checklist.data?.items ?? (isLive ? [] : STANDARD_QC_CHECKS)
  const points: QcPoint[] = qcItems.map((item) => ({
    key: item.key,
    label: rtl && item.labelAr ? item.labelAr : t(item.label),
  }))
  const done = points.filter((point) => checked[point.key]).length
  const complete = points.length > 0 && done === points.length

  // Named from the SOD table rather than hardcoded here, so the table is the
  // rule and this screen only says which activity it performs.
  const rule = sodRuleFor(QC_ACTIVITY)

  // The control is "whoever performed the repair must not pass its quality
  // check" — a question about a person and a record. This is a role proxy and
  // is wrong in both directions: it blocks every technician including one who
  // never touched this job, and lets a manager who did the repair through.
  // The real control runs server-side: `POST /jobs/:id/transition` into
  // `delivery` calls `requireSodClear`, which reads this card's audit trail and
  // refuses the actor who moved it through repair (`server/src/security/sod.ts`).
  // The refusal comes back as a 403 and this screen shows the server's own
  // sentence. The proxy stays because a screen that showed no warning at all
  // would be a worse lie than one that over-warns.
  const sodConflict = role === 'technician'

  // The server-computed trail (F-004). Live only: null on the fixtures, where
  // the proxy note above remains the honest fallback.
  const trail = useQuery<EntityHistory, RepositoryError>({
    queryKey: ['job-history', jobRef],
    queryFn: () => history!.job(jobRef as string),
    enabled: Boolean(jobRef) && Boolean(history),
    retry: false,
  })

  const atRepair = job?.stage === 'repair'
  const atQc = job?.stage === 'qc'
  // `jobcards:a` is what the server additionally demands to move qc → delivery.
  const mayPass = can('jobcards', 'a')

  async function handOver() {
    await stage.advance('qc', { reason: 'handed to quality control' })
  }

  async function approve() {
    if (sodConflict) {
      toast.show({
        title: t('Segregation of duties'),
        description: rule
          ? t('%a and %b must not be done by the same person.').replace('%a', t(rule.a)).replace('%b', t(rule.b))
          : t('The technician who performed the repair cannot pass its quality check.'),
        error: true,
      })
      return
    }
    if (!complete) {
      toast.show({
        title: t('Incomplete checklist'),
        description: `${done}/${points.length} ${t('checks recorded')}`,
        error: true,
      })
      return
    }
    /* The attempt is recorded first (D-219: the move out of QC reads it), then
     * the card moves, through the gate that checks the approval and the duty
     * conflict. A refused record stops here; nothing moved. */
    if (!(await record('pass', notes.trim()))) return
    await stage.advance('delivery', {
      reason: `qc ${done}/${points.length} passed`,
      then: '/workshop-signature',
    })
  }

  async function sendBack() {
    const reason = notes.trim()
    if (!reason) return
    if (!(await record('return', reason))) return
    if (await stage.advance('repair', { reason: `returned to repair by qc: ${reason}`.slice(0, 500) })) {
      setNotes('')
      setChecked({})
    }
  }

  async function record(result: 'pass' | 'return', text: string): Promise<boolean> {
    if (!job) return false
    setRecording(true)
    try {
      await recordQcResult(job._id ?? job.id, {
        result,
        items: points.map((point) => ({ key: point.key, passed: Boolean(checked[point.key]) })),
        ...(text ? { notes: text } : {}),
      })
      return true
    } catch (cause) {
      toast.show({
        title: t('Could not record the quality check'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
        error: true,
      })
      return false
    } finally {
      setRecording(false)
    }
  }

  const listProps: ChecklistProps = {
    points,
    checked,
    toggle: (key) => setChecked((previous) => ({ ...previous, [key]: !previous[key] })),
    done,
    editable: !recording,
  }

  /* The checklist read's own states. On a demo build there is nothing to read
   * and the standard six stand. */
  const listState = checklist.isError ? (
    <ErrorState
      title={t("Couldn't load this")}
      description={checklist.error?.message}
      onRetry={() => void checklist.refetch()}
    />
  ) : isLive && checklist.isLoading ? (
    <Loading inline label={t('Loading...')} />
  ) : null

  const returnButton = atQc ? (
    <Button
      variant="secondary"
      size="lg"
      className="text-salis-orange-ink"
      onClick={() => void sendBack()}
      disabled={stageBusy(stage) || recording || !notes.trim()}
    >
      <Icon name="RotateCcw" size={16} />
      {t(stageLabel(stage, 'Return to Repair'))}
    </Button>
  ) : null

  const primaryButton = atRepair ? (
    <Button size="lg" onClick={() => void handOver()} disabled={stageBusy(stage)}>
      <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} />
      {t(stageLabel(stage, 'Send to Quality Check'))}
    </Button>
  ) : (
    <Button
      size="lg"
      onClick={() => void approve()}
      disabled={sodConflict || !atQc || !mayPass || stageBusy(stage) || recording}
    >
      <Icon name="CheckCircle" size={16} />
      {t(stageLabel(stage, 'Approve QC'))}
    </Button>
  )

  const offStage =
    !atRepair && !atQc ? (
      <p className="m-0 text-label text-muted">
        {t('This job card is not at a stage quality control can act on.')}{' '}
        <span dir="ltr" className="font-mono">
          {job?.stage ?? '—'}
        </span>
      </p>
    ) : null

  const extras = (
    <>
      <WorkSummaryPanel
        loading={lines.isLoading}
        error={lines.isError ? (lines.error?.message ?? t("Couldn't load this")) : null}
        retry={() => void lines.refetch()}
        work={(lines.data ?? []) as readonly LineRow[]}
      />
      <TechnicianPanel technician={technician} />
      {history ? <AuditTrailPanel trail={trail} /> : null}
    </>
  )

  const layout: LayoutProps = {
    stage,
    plate,
    reviewer: { name: userName, role: roleLabel },
    listProps,
    listState,
    notes,
    setNotes,
    complete,
    sod: sodConflict ? <SodNotice /> : null,
    returnButton,
    primaryButton,
    offStage,
    extras,
  }
  return isMobile ? <MobileLayout {...layout} /> : <DesktopLayout {...layout} />
}

interface LayoutProps {
  stage: ReturnType<typeof useJobStage>
  plate?: string
  /** The signed-in user — the person a QC attempt from this screen records. */
  reviewer: { name: string; role: string }
  listProps: ChecklistProps
  listState: ReactNode
  notes: string
  setNotes: (value: string) => void
  complete: boolean
  sod: ReactNode
  returnButton: ReactNode
  primaryButton: ReactNode
  offStage: ReactNode
  extras: ReactNode
}

/* ----------------------------------------------------------------- desktop */

/** `QualityCheck.dc.html`: breadcrumb with the vehicle, the title over the
 *  reviewer, the rail, then the checklist beside an aside of notes and the
 *  verdict. The board's road-test tiles are not drawn — see the note at the
 *  foot of this file. */
function DesktopLayout(props: LayoutProps) {
  const { t } = usePreferences()
  const { stage, plate, reviewer, listProps, listState, notes, setNotes, complete } = props
  const { job } = stage

  return (
    <div className="flex w-full max-w-[1240px] flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <nav aria-label={t('Breadcrumb')} className="flex items-center gap-2 text-label text-muted">
          <Link to="/job-cards" className="text-muted no-underline hover:text-salis-blue">
            {t('Job cards')}
          </Link>
          <span aria-hidden>/</span>
          {job ? (
            <>
              <Link
                to={`/job-card-detail?id=${encodeURIComponent(job.id)}`}
                dir="ltr"
                className="font-mono text-muted no-underline hover:text-salis-blue"
              >
                {job.id}
              </Link>
              <span aria-hidden>/</span>
            </>
          ) : null}
          <span aria-current="page" className="font-semibold text-heading">
            {t('Quality Check')}
          </span>
        </nav>
        <span className="flex-1" />
        {job ? (
          <span className="text-label text-muted">
            {job.veh}
            {plate ? (
              <>
                {' · '}
                <span dir="ltr" className="font-mono font-semibold text-heading">
                  {plate}
                </span>
              </>
            ) : null}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Quality Check')}</h1>
        <span className="text-copy text-muted">
          {t('Reviewer')}: {reviewer.name} ({reviewer.role})
        </span>
      </div>

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      {props.sod}

      <div className="flex flex-wrap items-start gap-6">
        {listState ? (
          <div className="min-w-0 flex-[999_1_560px]">{listState}</div>
        ) : (
          <ChecklistPanel {...listProps} />
        )}

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <Card className="flex flex-col gap-3 p-6">
            <NotesField value={notes} onChange={setNotes} disabled={!job} rows={3} />
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <ReadinessChip complete={complete} />
            {props.offStage}
            {props.primaryButton}
            {props.returnButton}
          </Card>
          {props.extras}
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `QualityCheck.Mobile.dc.html`: navy sub-header, a strip holding the stage
 *  bar and the count, one scrolling column of check rows and the notes, the
 *  two actions pinned under it.
 *
 *  `/workshop-qc` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main`. */
function MobileLayout(props: LayoutProps) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const { stage, reviewer, listProps, listState, notes, setNotes } = props
  const { job } = stage
  const index = railIndexFor(job?.stage)

  return (
    <>
      <MobileSubHeader
        backTo={job ? `/job-card-detail?id=${encodeURIComponent(job.id)}` : '/job-cards'}
        title={t('Quality Check')}
        subtitle={
          <>
            {t('Progress')} <span dir="ltr">{index + 1}</span>/<span dir="ltr">{WORKSHOP_STAGES.length}</span>
            {' · '}
            {reviewer.name}
          </>
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws no overflow control and no other way to
                 reach navigation. The tablet gate requires a visible menu
                 button on every app-shell route at a mobile width, so the
                 control is added rather than the gate changed — as on the
                 check-in and inspection boards. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      {/* The board's strip: the six-segment bar over the checklist count. */}
      <div className="flex flex-shrink-0 flex-col gap-2.5 border-b border-border bg-card px-4 py-2.5 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageSegments index={index} />
        <div className="flex items-center justify-between text-label">
          <span className="font-semibold text-heading">{t('Checklist')}</span>
          <Count done={listProps.done} total={listProps.points.length} />
        </div>
      </div>

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageNotice stage={stage} />
        {props.sod}
        {listState ?? <MobileChecklist {...listProps} />}
        <div className="mt-1">
          <NotesField value={notes} onChange={setNotes} disabled={!job} rows={2} />
        </div>
        {props.offStage}
        <div className="mt-2 flex flex-col gap-3">{props.extras}</div>
      </div>

      <MobileActionBar secondary={props.returnButton} primary={props.primaryButton} />
    </>
  )
}

/** The billed work on this card, which is what "all repair items verified"
 *  is checked against. */
function WorkSummaryPanel({
  loading,
  error,
  retry,
  work,
}: {
  loading: boolean
  error: string | null
  retry: () => void
  work: readonly LineRow[]
}) {
  const { t } = usePreferences()
  return (
    <Card className="flex flex-col gap-3 p-6">
      <h2 className="m-0 font-display text-title-md text-heading">{t('Work Summary')}</h2>
      {error ? (
        <ErrorState title={t("Couldn't load this")} description={error} onRetry={retry} />
      ) : loading ? (
        <Loading inline label="Loading parts..." />
      ) : work.length === 0 ? (
        <EmptyState
          icon="FileText"
          title={t('No billed work yet')}
          description={t('Parts appear here once they are billed to this job card.')}
        />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {work.map((item, index) => (
            <li key={item._id ?? `${item.desc}-${index}`} className="flex items-center gap-2.5 text-[13px]">
              <Icon
                name={item.kind === 'labour' ? 'Wrench' : 'Package'}
                size={14}
                className="text-muted"
                aria-label={t(item.kind === 'labour' ? 'Labour' : 'Parts')}
              />
              <span className="min-w-0 flex-1 truncate text-body">{item.desc}</span>
              <Money sar={item.unit} className="font-semibold text-heading" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* What the boards draw that this does not, recorded in WAVE-0:
 *
 *  - The road-test tiles, distance and odometer-after. No column holds a
 *    road-test distance, and the only odometer the job card carries is the
 *    reading at check-in; a reading after the drive would be a number made up.
 *  - The boards' seven points, for the reason given above `STANDARD_QC_CHECKS`.
 *  - The checklist rows' second line in the other script. The app speaks one
 *    language at a time; the label shown is the garage's Arabic one where it
 *    gave one.
 *  - The reviewer's job title. The subtitle names the signed-in user and their
 *    role, which is who a QC attempt from this screen is recorded against. */
