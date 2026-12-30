/* Design: project/workshop-flow/QualityCheck{,.Dark,.Mobile,.Mobile.Dark}.dc.html */
import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DEFAULT_QC_CHECKLIST } from '@contract'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { BiLabel } from '@/components/ui/BiLabel'
import { StatusChip } from '@/components/ui/StatusChip'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { useIsMobile } from '@/lib/useMediaQuery'
import { sodRuleFor } from '@/data/rbac'
import { history, isLive, RepositoryError, type EntityHistory } from '@/data/repository'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { ChosenJob } from './ChosenJob'
import { StageNotice, stageBusy } from './StageNotice'
import { StageHeader, StagePanel, useIsWorkshopTablet } from './StageFrame'
import { useJobStage } from './useJobStage'
import { fetchQcChecklist, recordQcResult } from './api'
import { QcAuditTrail } from './QcAuditTrail'
import { QcChecklistCard } from './QcChecklistCard'
import { QcRoadTestCard } from './QcRoadTestCard'
import { EMPTY_ROAD_TEST, readRoadTest } from './qc-road-test'
import { QcSavedResult, latestQcAttempt } from './qc-saved-result'
import type { QualityControlRow } from '@/data/repository'

/** Stage 5 — quality gate before the vehicle goes back to the customer.
 *
 *  Two moves live here, because the stage machine has two: a card at `repair`
 *  is handed to QC (`repair → qc`), and a card at `qc` is either passed
 *  (`qc → delivery`) or sent back (`qc → repair`). They are deliberately not
 *  one button. Whoever moves a card out of `repair` is claiming to have done
 *  the work, and that claim is exactly what the segregation-of-duties check
 *  reads back when someone tries to pass it — chaining both moves into one
 *  click would make every user fail their own QC.
 *
 *  The boards draw a tick box per point, a road test with its notes, and the
 *  verdict. A tick is what the record holds, so what the screen shows is what
 *  is saved. Kept beside them, because they are real and nothing else shows
 *  them: the separation-of-duties notice, the audit trail, the work done and
 *  the technician, and the button that brings a card here from repair. */

/** What this screen does, in the SOD table's own words. */
const QC_ACTIVITY = 'Pass quality check'

export function WorkshopQC() {
  return (
    <ChosenJob screen="qc">
      <QcForJob />
    </ChosenJob>
  )
}

function QcForJob() {
  const { t, rtl } = usePreferences()
  const { role, roleMeta, userName, can } = useSession()
  const isMobile = useIsMobile()
  const isTablet = useIsWorkshopTablet()
  const toast = useToast()
  const stage = useJobStage()
  const client = useQueryClient()
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [roadTest, setRoadTest] = useState(EMPTY_ROAD_TEST)
  const [notes, setNotes] = useState('')
  const [draftFor, setDraftFor] = useState<string | undefined>(undefined)
  const [recording, setRecording] = useState(false)

  const job = stage.job
  /* The result already recorded for this card (4.4.1 · RQ4).
   *
   *  A QC attempt is a `quality_control` row: what was checked, as the
   *  inspector saw it, and the decision. The register keeps every attempt —
   *  a return and then a pass are two rows — and the gate reads the latest
   *  one to decide the card's next move (D-219). Until now the screen held
   *  the answers in local state and never read that record back, so opening
   *  the QC screen of a card that had already been checked showed an empty
   *  checklist as though nothing had been recorded.
   *
   *  The read is the registered collection — tenant-scoped and permission-
   *  checked by the router, like every other read on this screen. */
  const jobRef = job?._id ?? job?.id
  /* Ticks belong to the car they were made for: opening another card starts
   * from an empty check, never from the last one's. */
  if (jobRef !== draftFor) {
    setDraftFor(jobRef)
    setChecked({})
    setRoadTest(EMPTY_ROAD_TEST)
    setNotes('')
  }
  const attempts = useCollection(
    'qualityControl',
    { filter: { jobCardId: jobRef ?? '' } },
    { enabled: Boolean(jobRef) }
  )
  const savedAttempt = latestQcAttempt((attempts.data ?? []) as readonly QualityControlRow[])
  /* A pass already on file is the approval this screen acts on: the card
   * moves, and the attempt is not written a second time. */
  const savedPass = savedAttempt?.passed === true
  const technicians = useCollection('technicians')
  const invoices = useCollection('invoices', { filter: { jobCardId: job?._id ?? '' } })
  const invoice = invoices.data?.[0] as { _id?: string } | undefined
  const lines = useCollection('invoiceLines', { filter: { invoiceId: invoice?._id ?? '' } })

  const checklist = useQuery({
    queryKey: ['workshop', 'qc-checklist'],
    queryFn: fetchQcChecklist,
    enabled: isLive,
  })
  /* A live build that could not read the list shows that, not the standard
   * seven: a garage with its own list would tick points the server refuses. */
  const qcItems = isLive ? (checklist.data?.items ?? []) : DEFAULT_QC_CHECKLIST

  /* A pass on file is what stands: its answers are the ones shown, and the
   * ones a later return repeats. */
  const answers = savedPass
    ? Object.fromEntries((savedAttempt?.checklist ?? []).map((item) => [item.key, item.passed]))
    : checked
  const done = qcItems.filter((item) => answers[item.key]).length
  const complete = qcItems.length > 0 && done === qcItems.length
  const checkInKm = job?.odometerKm ?? null
  const reading = readRoadTest(roadTest, checkInKm)
  const roadTestWrong = reading.distanceInvalid || reading.odometerInvalid || reading.odometerBelowCheckIn

  // Named from the SOD table rather than hardcoded here, so the table is the
  // rule and this screen only says which activity it performs.
  const rule = sodRuleFor(QC_ACTIVITY)

  // The control is "whoever performed the repair must not pass its quality
  // check" — a question about a person and a record. This is still a role
  // proxy, and the proxy is wrong in both directions: it blocks every
  // technician including one who never touched this job, and it lets a manager
  // who did the repair sign off their own work.
  //
  // The real control now exists and runs — server-side. `POST
  // /jobs/:id/transition` into `delivery` calls `requireSodClear`, which reads
  // this job card's audit trail and refuses the actor who moved it through
  // repair (`server/src/security/sod.ts`). The refusal comes back as a 403 and
  // this screen shows the server's own sentence, so the enforcement is real
  // whatever the proxy below decides. §36 is why that distinction matters.
  //
  // What is missing for the client half is a way to read one record's trail.
  // The audit log is not a registered collection and no route exposes it, so
  // `sodViolation(QC_ACTIVITY, user.id, history)` in `data/rbac.ts` still has
  // no history to be given. It needs `GET /jobs/:id/history` returning
  // `{ actorId, action, entity, before, after }` rows for this entity — the
  // same shape `readHistory` already builds server-side. Requested; until it
  // exists the proxy stays, because a screen that showed no warning at all
  // would be a worse lie than one that over-warns.
  const sodConflict = role === 'technician'

  // The real segregation-of-duties surface (F-004). The server computes this
  // job card's audit trail and names any conflict — whoever performed the repair
  // must not also pass its quality check — so the screen highlights it per row
  // rather than standing on the role proxy above. Live only: null on the
  // fixtures, where the proxy note remains the honest fallback.
  const trail = useQuery<EntityHistory, RepositoryError>({
    queryKey: ['job-history', jobRef],
    queryFn: () => history!.job(jobRef as string),
    enabled: Boolean(jobRef) && Boolean(history),
    retry: false,
  })
  const conflictActorIds = new Set((trail.data?.sodConflicts ?? []).map((c) => c.actorId))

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
          ? t('%a and %b must not be done by the same person.')
              .replace('%a', t(rule.a))
              .replace('%b', t(rule.b))
          : t('The technician who performed the repair cannot pass its quality check.'),
        error: true,
      })
      return
    }
    /* An approval already on file is the approval this button acts on: the
     * card moves and the attempt is not written a second time. The register
     * keeps every attempt, so a second copy of the same decision would make
     * it read as though it had happened twice. */
    if (!savedPass) {
      if (!complete) {
        toast.show({
          title: t('Incomplete checklist'),
          description: `${done}/${qcItems.length} ${t('checks recorded')}`,
          error: true,
        })
        return
      }
      /* The attempt is recorded first (D-219: the move out of QC reads it), then
       * the card moves, through the gate that checks the approval and the duty
       * conflict. A refused record stops here; nothing moved. */
      if (!(await record('pass'))) return
    }
    await stage.advance('delivery', {
      reason: `qc ${done}/${qcItems.length} passed`,
      then: '/workshop-delivery',
    })
  }

  async function sendBack() {
    const reason = notes.trim()
    if (!reason) return
    if (!(await record('return'))) return
    if (await stage.advance('repair', { reason: `returned to repair by qc: ${reason}`.slice(0, 500) })) {
      setNotes('')
      setChecked({})
      setRoadTest(EMPTY_ROAD_TEST)
    }
  }

  async function record(result: 'pass' | 'return'): Promise<boolean> {
    if (!job) return false
    setRecording(true)
    try {
      await recordQcResult(job._id ?? job.id, {
        result,
        items: qcItems.map((item) => ({ key: item.key, passed: Boolean(answers[item.key]) })),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(reading.roadTestM !== undefined ? { roadTestM: reading.roadTestM } : {}),
        ...(reading.odometerAfterKm !== undefined ? { odometerAfterKm: reading.odometerAfterKm } : {}),
      })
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
    /* The attempt on file just changed, so the record this screen reads has
     * to change with it: a pass that has just been returned would still read
     * as a pass here, "Ready for delivery" would stay lit, and the next
     * approval would skip recording the pass it believes is already there.
     * The write is the authority, not the transition that follows it — a
     * return that moved the card back to repair is the attempt on file even
     * when the move itself failed. */
    await client.invalidateQueries({ queryKey: queryKeys.all('qualityControl') })
    return true
  }

  const technician = job?.assignedTechId
    ? (technicians.data as readonly TechnicianRow[] | undefined)?.find(
        (row) => row._id === job.assignedTechId
      )
    : undefined
  const work = (lines.data ?? []) as readonly LineRow[]

  /* Whoever is signed in is who the check is recorded against, so the header
   * names them only while there is a check to record. */
  const reviewer = atQc && !savedPass ? `${userName} (${t(roleMeta.label)})` : savedAttempt?.inspectedByName
  const locked = !atQc || recording

  const returnButton = atQc ? (
    <Button
      variant="secondary"
      size="lg"
      className={cn(isMobile ? 'min-w-0 px-3' : 'w-full', isTablet && 'min-h-16')}
      onClick={() => void sendBack()}
      loading={recording && Boolean(notes.trim())}
      /* `repair`, the move `sendBack` actually makes. The card's next stage
       * from `qc` is `delivery`, whose grant is the QC approval - which this
       * button is not. */
      disabled={stageBusy(stage, 'repair') || !notes.trim() || roadTestWrong || qcItems.length === 0}
    >
      {isMobile ? t('Return to Repair') : <Bilingual en="Return to Repair" ar="إعادة للإصلاح" />}
    </Button>
  ) : null
  const primaryButton = atRepair ? (
    <Button
      size="lg"
      className={cn(isMobile ? 'flex-1' : 'w-full', isTablet && 'min-h-16')}
      onClick={() => void handOver()}
      loading={stage.status === 'saving'}
      disabled={stageBusy(stage) && stage.status !== 'saving'}
    >
      <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={18} />
      <Bilingual en="Send to Quality Check" ar="إرسال لفحص الجودة" subClassName="text-current" />
    </Button>
  ) : (
    <Button
      size="lg"
      className={cn(isMobile ? 'min-w-0 flex-1' : 'w-full', isTablet && 'min-h-16')}
      onClick={() => void approve()}
      loading={stage.status === 'saving' || (recording && !notes.trim())}
      disabled={
        sodConflict || !atQc || !mayPass || roadTestWrong || recording || (stageBusy(stage) && stage.status !== 'saving')
      }
    >
      {isMobile ? t('Approve QC') : <Bilingual en="Approve QC" ar="اعتماد الجودة والانتقال للتسليم" subClassName="text-current" />}
    </Button>
  )

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Quality Check"
        title="Quality Check"
        titleEn="Quality Check"
        dual
        subtitle={reviewer ? `${t('Reviewer')}: ${reviewer}` : undefined}
        job={job}
      />

      <StageNotice stage={stage} />

      {sodConflict ? (
        <DutyNotice title={t('Segregation of duties')}>
          {t('The technician who performed the repair cannot pass its quality check.')}{' '}
          {t('Ask a QC inspector or the branch manager to sign off.')}
        </DutyNotice>
      ) : null}
      {trail.data?.sodConflicts.length ? (
        <DutyNotice title={t('Segregation-of-duties conflict')}>
          {trail.data.sodConflicts.map((c) => (
            <span key={`${c.a}-${c.b}`} className="block">
              {t(c.a)} + {t(c.b)} — {c.risk}
            </span>
          ))}
        </DutyNotice>
      ) : null}

      {/* The attempt on file, read-only: the record the gate reads, not a
          draft of one. */}
      {savedAttempt ? <QcSavedResult attempt={savedAttempt} /> : null}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-6">
          {/* A pass on file stands in for the checklist: an empty one beneath
              it would say every point is still pending. */}
          {savedPass ? null : checklist.isError ? (
            <Card className="p-0">
              <ErrorState
                title={t('Could not load the checklist')}
                description={t('Nothing can be recorded until it loads.')}
                onRetry={() => void checklist.refetch()}
              />
            </Card>
          ) : qcItems.length === 0 ? (
            <Card className="p-5">
              <Loading inline label="Loading the checklist…" />
            </Card>
          ) : (
            <QcChecklistCard
              items={qcItems}
              checked={checked}
              disabled={locked}
              onToggle={(key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
            />
          )}
        </div>

        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          {savedPass && !atQc ? null : (
            <QcRoadTestCard
              draft={roadTest}
              reading={reading}
              checkInKm={checkInKm}
              notes={notes}
              showFigures={!savedPass}
              disabled={locked}
              onDraft={setRoadTest}
              onNotes={setNotes}
            />
          )}

          {isMobile ? null : (
            <Card className="flex flex-col items-stretch gap-3 p-5 desktop:p-6">
              <span className="flex">
                <StatusChip tone={complete || savedPass ? 'done' : 'attention'}>
                  <BiLabel label={complete || savedPass ? 'Ready for delivery' : 'Items remaining'} size="sm" inline />
                </StatusChip>
              </span>
              {primaryButton}
              {returnButton}
            </Card>
          )}
        </div>
      </div>

      {/* Not on the board: what was done to the car, and by whom. */}
      <div className="flex flex-wrap items-start gap-6">
        <StagePanel icon="FileText" title="Work Summary" className="flex-[2_1_340px]">
          {lines.isLoading ? (
            <Loading inline label="Loading parts..." />
          ) : work.length === 0 ? (
            <EmptyState
              icon="FileText"
              title={t('No billed work yet')}
              description={t('Parts appear here once they are billed to this job card.')}
            />
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {work.map((item, index) => (
                <li
                  key={item._id ?? `${item.desc}-${index}`}
                  className="flex items-center gap-2.5 text-sm"
                >
                  <Icon
                    name={item.kind === 'labour' ? 'Wrench' : 'Package'}
                    size={16}
                    className="flex-shrink-0 text-muted"
                    aria-label={t(item.kind === 'labour' ? 'Labour' : 'Parts')}
                  />
                  <span className="min-w-0 flex-1 truncate text-body">{item.desc}</span>
                  <Money sar={item.unit} className="font-semibold text-heading" />
                </li>
              ))}
            </ul>
          )}
        </StagePanel>

        <StagePanel icon="User" title="Assigned Technician" className="flex-[1_1_280px]">
          {technician ? (
            <div className="flex items-center gap-3">
              <Avatar name={technician.name} size={40} />
              <div>
                <p className="m-0 text-sm font-semibold text-heading">{technician.name}</p>
                <p className="m-0 mt-0.5 text-xs text-muted">
                  {sodConflict
                    ? `${t('Signed in as')} ${roleMeta.label}`
                    : technician.specialty || t('Assigned Technician')}
                </p>
              </div>
            </div>
          ) : (
            <p className="m-0 text-sm text-muted">{t('No technician assigned yet')}</p>
          )}
        </StagePanel>
      </div>

      {history ? <QcAuditTrail trail={trail} conflictActorIds={conflictActorIds} /> : null}

      {atRepair || atQc ? null : (
        <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
          {t('This job card is not at a stage quality control can act on.')}{' '}
          <StatusChip tone="neutral">
            <span dir="ltr" className="font-mono">
              {job?.stage ?? '—'}
            </span>
          </StatusChip>
        </p>
      )}

      {isMobile ? (
        <BottomActionBar>
          {returnButton}
          {primaryButton}
        </BottomActionBar>
      ) : null}
    </div>
  )
}

/** The orange notice that two duties have met in one person. */
function DutyNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card tint="orange" role="note" className="flex items-start gap-3 p-4">
      <Icon name="AlertTriangle" size={20} className="mt-0.5 flex-shrink-0 text-orange-ink" />
      <div className="min-w-0">
        <p className="m-0 text-sm font-semibold text-orange-ink">{title}</p>
        <p className="m-0 mt-0.5 text-sm text-body">{children}</p>
      </div>
    </Card>
  )
}

type TechnicianRow = RowOf<'technicians'> & { _id?: string }
type LineRow = RowOf<'invoiceLines'> & { _id?: string }
