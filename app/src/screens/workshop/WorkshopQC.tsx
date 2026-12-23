import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { Bilingual } from '@/components/ui/Bilingual'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { biLabelBoth } from '@/components/ui/BiLabel'
import { TriStateControl, type InspectionResult } from '@/components/ui/TriStateControl'
import { Avatar } from '@/components/ui/Avatar'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Money } from '@/components/ui/Money'
import { EmptyState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { sodRuleFor } from '@/data/rbac'
import { history, isLive, RepositoryError, type EntityHistory } from '@/data/repository'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { queryKeys, useCollection, type RowOf } from '@/data/useCollection'
import { StageNotice, stageBusy } from './StageNotice'
import { ItemsLeftBadge, StageActions, StageHeader, StagePanel, useIsWorkshopTablet } from './StageFrame'
import { useJobStage } from './useJobStage'
import { fetchQcChecklist, recordQcResult, type QcChecklistItem } from './api'
import { QcSavedResult, latestQcAttempt } from './qc-saved-result'
import type { QualityControlRow } from '@/data/repository'
import { Textarea } from '@/components/ui/Textarea'

/** The standard six, for a build with no API to ask. The server's list
 *  (`GET /workshop/qc-checklist`, D-220) is the one a live build checks — the
 *  garage's own, or these same six under the same keys. */
const STANDARD_QC_CHECKS: readonly QcChecklistItem[] = [
  { key: 'repair_verified', label: 'Repair Verified' },
  { key: 'fluids_topped', label: 'Fluids Topped' },
  { key: 'test_drive', label: 'Test Drive' },
  { key: 'cleaned', label: 'Cleaned' },
  { key: 'final_inspection', label: 'Final Inspection' },
  { key: 'documents_ready', label: 'Documents Ready' },
]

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
 *  **Workshop Flow canvas port.** The board's per-row status chip is live:
 *  every check reads `Pending` until it is answered and `QC Pass` once it is
 *  OK, bilingually, following its own result control (`QC_ROW_CHIP`); the
 *  page title is a dual label; the work-summary
 *  line icons sit in the board's blue tint chips. Two things the board draws
 *  are absent on purpose. The technician's `★ 4.9` — no collection, contract
 *  entity or route holds a per-technician rating, so the figure could only be
 *  invented, which is what `check-no-fake` exists to stop. And the page-title
 *  synonym "Quality Control" — the heading keeps `Quality Check`, the stage's
 *  own name and the one the board's own stepper draws, so one screen does not
 *  carry two names for the same step. The phone board drops the stepper; it
 *  stays, for the same reason JobCardDetail keeps the odometer: it is the
 *  real progress of this job card, not decoration. */
/** The board's per-row status chip, keyed by the row's own result. The board
 *  draws two states — `QC Pass` and `Pending` — for a row that is either
 *  ticked or not; this screen's rows are three-way, so a row marked Monitor or
 *  Needs repair names that instead of reading as still pending. */
const QC_ROW_CHIP: Record<InspectionResult | 'pending', { label: string; tone: StatusTone }> = {
  pending: { label: 'Pending', tone: 'neutral' },
  ok: { label: 'QC Pass', tone: 'done' },
  monitor: { label: 'Monitor', tone: 'progress' },
  repair: { label: 'Needs repair', tone: 'attention' },
}

/** What this screen does, in the SOD table's own words. */
const QC_ACTIVITY = 'Pass quality check'

export function WorkshopQC() {
  const { t, rtl, ar } = usePreferences()
  const { role, roleMeta, can } = useSession()
  const isMobile = useIsMobile()
  const isTablet = useIsWorkshopTablet()
  const toast = useToast()
  const stage = useJobStage()
  const client = useQueryClient()
  /* Each item's result on the three-way control (MASTER §5). Only «سليم ·
   * OK» records the item as passed: Monitor and Needs repair are both "not
   * passed" to the server (D-219), which refuses a pass that has any — so the
   * quality gate reads exactly as strictly as the checkbox did. */
  const [results, setResults] = useState<Record<string, InspectionResult>>({})
  const [returnReason, setReturnReason] = useState('')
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
  const qcItems = checklist.data?.items ?? STANDARD_QC_CHECKS
  /* The label shown is the garage's own Arabic one where it gave one. The key
   * is what the server records. */
  const labelOf = (item: QcChecklistItem) => (rtl && item.labelAr ? item.labelAr : item.label)
  const itemResults = () => qcItems.map((item) => ({ key: item.key, passed: results[item.key] === 'ok' }))

  /* The counts follow the record when there is one: a card whose approval is
   * already on file has passed its checks, whatever the empty draft beneath
   * it says. */
  const recorded = savedPass ? (savedAttempt?.checklist ?? []) : []
  const done = recorded.length
    ? recorded.filter((item) => item.passed).length
    : qcItems.filter((item) => results[item.key] === 'ok').length
  const answered = recorded.length ? recorded.length : qcItems.filter((item) => results[item.key]).length
  const returned = qcItems.filter((item) => results[item.key] === 'repair').length
  const complete = done === qcItems.length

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
      then: '/workshop-signature',
    })
  }

  async function sendBack() {
    const reason = returnReason.trim()
    if (!reason) return
    if (!(await record('return', reason))) return
    if (await stage.advance('repair', { reason: `returned to repair by qc: ${reason}`.slice(0, 500) })) {
      setReturnReason('')
      setResults({})
    }
  }

  async function record(result: 'pass' | 'return', notes?: string): Promise<boolean> {
    if (!job) return false
    setRecording(true)
    try {
      await recordQcResult(job._id ?? job.id, { result, items: itemResults(), ...(notes ? { notes } : {}) })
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
     * as a pass here, "Ready for Delivery" would stay lit, and the next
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

  const returnHelp = returned
    ? t('Items marked Needs repair go back with the reason you write here.')
    : t('Say what failed, so the technician knows what to fix.')

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Quality Check"
        title="Quality Check"
        titleEn="Quality Check"
        dual
        job={job}
        meta={
          /* The artboard's «٥ من ٦ ناجحة»: items passed, not merely answered —
           * a pass needs all of them. */
          <span className="flex items-baseline gap-1.5 text-sm text-muted">
            <span dir="ltr" className="font-mono text-base font-semibold text-heading">
              {done}/{qcItems.length}
            </span>
            {t('passed')}
          </span>
        }
      />

      <StageNotice stage={stage} />

      {sodConflict ? (
        <Card tint="orange" className="flex items-start gap-3 p-4">
          <Icon name="AlertTriangle" size={20} className="mt-0.5 flex-shrink-0 text-orange-ink" />
          <div>
            <p className="m-0 text-sm font-semibold text-orange-ink">
              {t('Segregation of duties')}
            </p>
            <p className="m-0 mt-0.5 text-sm text-body">
              {t('The technician who performed the repair cannot pass its quality check.')}{' '}
              {t('Ask a QC inspector or the branch manager to sign off.')}
            </p>
          </div>
        </Card>
      ) : null}

      {/* The segregation-of-duties surface, from the server-computed trail. */}
      {history ? (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-2.5 border-0 border-b border-solid border-border p-3.5">
            <Icon name="History" size={16} className="flex-shrink-0 text-salis-blue" />
            <div className="min-w-0">
              <p className="font-action text-sm font-semibold text-heading">{t('Audit trail')}</p>
              <p className="mt-0.5 text-xs text-muted">
                {t('Who did what on this job card, and any duties held by one person.')}
              </p>
            </div>
          </div>
          {trail.isLoading ? (
            <div className="p-4">
              <Loading inline label="Loading trail..." />
            </div>
          ) : trail.isError ? (
            <div className="p-4">
              <EmptyState
                icon="ShieldAlert"
                title={t("Couldn't load the audit trail")}
                description={trail.error?.message}
              />
            </div>
          ) : (
            <>
              {conflictActorIds.size > 0 ? (
                <div
                  role="note"
                  className="flex items-start gap-2.5 border-0 border-b border-solid border-border bg-orange-tint p-3.5"
                >
                  <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-orange-ink" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-orange-ink">
                      {t('Segregation-of-duties conflict')}
                    </p>
                    {trail.data?.sodConflicts.map((c) => (
                      <p key={`${c.a}-${c.b}`} className="mt-0.5 text-xs text-body">
                        {t(c.a)} + {t(c.b)} — {c.risk}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
              {trail.data?.entries.length ? (
                <ul className="m-0 flex list-none flex-col p-0">
                  {trail.data.entries.map((entry, index) => {
                    const conflicted = entry.actorId != null && conflictActorIds.has(entry.actorId)
                    return (
                      <li
                        key={entry.id}
                        className={
                          'flex items-start gap-3 p-3.5 ' +
                          (index ? 'border-0 border-t border-solid border-border ' : '') +
                          (conflicted ? 'bg-orange-tint' : '')
                        }
                      >
                        <Icon
                          name={conflicted ? 'AlertTriangle' : 'CircleDot'}
                          size={14}
                          className={'mt-0.5 flex-shrink-0 ' + (conflicted ? 'text-orange-ink' : 'text-muted')}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-heading">
                            {t(entry.action)}
                            {entry.activities.length ? (
                              <span className="ms-1.5 font-normal text-muted">
                                · {entry.activities.map((a) => t(a)).join(', ')}
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {entry.actorRole || t('unknown role')}
                            {entry.at ? ` · ${t(entry.at)}` : ''}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <div className="p-4">
                  <EmptyState icon="History" title={t('No trail entries recorded yet.')} />
                </div>
              )}
            </>
          )}
        </Card>
      ) : null}

      {/* The attempt on file, read-only: the record the gate reads, not a
          draft of one. */}
      {savedAttempt ? <QcSavedResult attempt={savedAttempt} /> : null}

      <div className="flex flex-wrap items-start gap-6">
        <StagePanel
          icon="ClipboardCheck"
          title="QC Checklist"
          className="flex-[999_1_560px]"
          action={
            complete || savedPass ? (
              <StatusChip tone="done">{t('Ready for Delivery')}</StatusChip>
            ) : (
              <ItemsLeftBadge left={qcItems.length - answered} />
            )
          }
        >
          {savedPass ? (
            /* The approval on file stands in for the checklist: the draft
               beneath it would say every item is pending, which is not what
               the record says. */
            <ReadOnlyNotice message={t('This result has already been recorded and cannot be changed here.')} />
          ) : (
          <ul className="m-0 flex list-none flex-col p-0">
            {qcItems.map((item) => {
              const label = labelOf(item)
              const chip = QC_ROW_CHIP[results[item.key] ?? 'pending']
              return (
                <li
                  key={item.key}
                  className="flex flex-wrap items-center gap-3 border-0 border-b border-solid border-border py-4 first:pt-0 last:border-b-0 last:pb-0"
                >
                  <span className="min-w-[140px] flex-1 text-[15px] font-semibold text-heading">{t(label)}</span>
                  <StatusChip tone={chip.tone}>{biLabelBoth(chip.label, rtl, ar)}</StatusChip>
                  <TriStateControl
                    label={label}
                    value={results[item.key] ?? null}
                    size={isTablet ? 'lg' : 'md'}
                    disabled={!atQc || recording}
                    onChange={(next) => setResults((prev) => ({ ...prev, [item.key]: next }))}
                    className={isMobile ? 'w-full' : 'min-w-0 flex-[1_1_420px]'}
                  />
                </li>
              )
            })}
          </ul>
          )}
        </StagePanel>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          <StagePanel icon="FileText" title="Work Summary">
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

          <StagePanel icon="User" title="Assigned Technician">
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
      </div>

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

      {atQc ? (
        <StagePanel icon="RotateCcw" title="Return to Repair" tint={returned ? 'orange' : undefined}>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="qc-return-reason" className="text-sm font-semibold text-heading">
              {t('Why does it go back to repair?')}
            </label>
            <Textarea
              id="qc-return-reason"
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              maxLength={2000}
              rows={3}
              aria-describedby="qc-return-help"
            />
            <span id="qc-return-help" className="text-xs text-muted">
              {returnHelp}
            </span>
          </div>
        </StagePanel>
      ) : null}

      <StageActions
        note={atQc ? t('Any item not OK sends the card back to the technician with the reason. A pass needs every item OK.') : null}
        secondary={
          atQc ? (
            <Button
              variant="secondary"
              size="lg"
              className={cn(isMobile && 'w-full', isTablet && 'min-h-16')}
              onClick={() => void sendBack()}
              loading={recording && Boolean(returnReason.trim())}
              /* `repair`, the move `sendBack` actually makes. The card's
               * next stage from `qc` is `delivery`, whose grant is the QC
               * approval - which this button is not. */
              disabled={stageBusy(stage, 'repair') || !returnReason.trim()}
            >
              <Icon name="RotateCcw" size={18} />
              <Bilingual en="Return to Repair" ar="إعادة للإصلاح" inline />
            </Button>
          ) : null
        }
        primary={
          atRepair ? (
            <Button
              size="lg"
              className={cn(isMobile ? 'flex-1' : 'min-w-[240px]', isTablet && 'min-h-16')}
              onClick={() => void handOver()}
              loading={stage.status === 'saving'}
              disabled={stageBusy(stage) && stage.status !== 'saving'}
            >
              <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={18} />
              <Bilingual en="Send to Quality Check" ar="إرسال لفحص الجودة" inline subClassName="text-current" />
            </Button>
          ) : (
            <Button
              size="lg"
              className={cn(isMobile ? 'flex-1' : 'min-w-[240px]', isTablet && 'min-h-16')}
              onClick={() => void approve()}
              loading={stage.status === 'saving' || (recording && !returnReason.trim())}
              disabled={sodConflict || !atQc || !mayPass || (stageBusy(stage) && stage.status !== 'saving')}
            >
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Approve QC" ar="اعتماد الجودة والانتقال للتسليم" inline subClassName="text-current" />
            </Button>
          )
        }
      />
    </div>
  )
}

type TechnicianRow = RowOf<'technicians'> & { _id?: string }
type LineRow = RowOf<'invoiceLines'> & { _id?: string }
