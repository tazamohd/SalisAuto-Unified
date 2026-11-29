/* Design: project/finance-flow/JobBilling.dc.html (the delivery & billing
 * stage; the checklist, odometer and signature panels predate that board). */
import { useEffect, useState } from 'react'
import { DATE_TIME, formatDate, formatKm } from '@/lib/format'
import { useNavigate, useSearchParams } from 'react-router'
import { Bilingual } from '@/components/ui/Bilingual'
import { BiLabel } from '@/components/ui/BiLabel'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { MonoId } from '@/components/ui/MonoId'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { Input } from '@/components/ui/Input'
import { WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { Checklist, countChecked, type ChecklistItem } from '@/components/ui/Checklist'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { RepositoryError, type DeliverySignoffChecklist, type EstimateRow } from '@/data/repository'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { asPatch } from '@/screens/registry/writes'
import { StageGateNote, StageNotice, stageBusy } from './StageNotice'
import { StageActions, StageHeader, StagePanel } from './StageFrame'
import { stageNotReached } from './stages'
import { useJobStage } from './useJobStage'
import { issueGatePass } from './gate-pass-api'
import { GatePassQr } from './GatePassQr'
import { DeliveryBilling, InvoicePreview, billingState, collectionChip } from './DeliveryBilling'

/** The board's rail: the six workshop stages with delivery renamed for what
 *  the desk does there, then the two finance stages the card goes on to. Keys
 *  outside the workshop flow carry their own copy through `t()`. */
const BILLING_RAIL = [
  'Check-In',
  'Inspection',
  'Estimate',
  'Repair',
  'Quality Check',
  'Delivery & billing',
  'Paid / on account',
  'Closed',
] as const

const RAIL_ROUTES: Record<string, string> = {
  'Check-In': '/workshop-check-in',
  Inspection: '/workshop-inspection',
  Estimate: '/workshop-estimate',
  Repair: '/job-card-detail',
  'Quality Check': '/workshop-qc',
  'Delivery & billing': '/workshop-delivery',
}

type ChecklistKey = 'customerNotified' | 'keysReturned' | 'documentsReady' | 'invoiceAttached' | 'cleaned' | 'qualityCheck'

const DELIVERY_CHECKS: readonly (ChecklistItem & { key: ChecklistKey })[] = [
  { icon: 'Bell', label: 'Customer Notified', key: 'customerNotified' },
  { icon: 'Key', label: 'Keys Returned', key: 'keysReturned' },
  { icon: 'FileText', label: 'Documents Ready', key: 'documentsReady' },
  { icon: 'Receipt', label: 'Invoice Attached', key: 'invoiceAttached' },
  { icon: 'Sparkles', label: 'Cleaned', key: 'cleaned' },
  { icon: 'Eye', label: 'Quality Check', key: 'qualityCheck' },
]

/** The live invoice row carries the VAT split the server computed from its
 *  lines (F-029); the fixture row carries only the pre-formatted `amount`. */
type Invoice = RowOf<'invoices'> & {
  _id?: string
  taxHalalas?: number
  totalHalalas?: number
}

type Signoff = RowOf<'deliverySignoffs'>

/** A value nobody wrote down. The house mark for "not recorded" — never a
 *  reading of zero, which is a number an odometer can really show. */
const NOT_RECORDED = '—'

/** The pass that lets this vehicle out of the yard (MM-09). */
type GatePass = RowOf<'gatePasses'>

/** Stage 6 — hand the vehicle back and close the job (Sprint 2, P0 backlog
 *  item 4).
 *
 *  The invoice summary is the real invoice raised for this job card —
 *  `invoices` filtered by `jobCardId`, its lines split into parts and labour
 *  the same way `WorkshopQC` reads them. The checklist and the odometer
 *  reading are now real too: both are held here as local state while the
 *  advisor is working through them, then persisted onto the
 *  `deliverySignoffs` row `WorkshopSignature.tsx` created — the same row the
 *  signature image lives on — through the generic collection's `PATCH`, the
 *  moment before the stage actually advances. Completing delivery without a
 *  captured signature is refused outright: a hand-off record with no signature
 *  on it is not one.
 *
 *  The headings come from the shared `StageHeader` and `StagePanel`; the page
 *  title and the checklist rows carry both languages, the way the Workshop
 *  Flow canvas draws them. The board's odometer strip is live: the reading
 *  the car arrived at — this job card's own check-in reading — beside the one
 *  it leaves at, which is the field the advisor fills in. A card opened
 *  without a check-in reading shows the not-recorded dash rather than the
 *  board's drawn 42,180 km or a reading of zero. The board draws no signature
 *  and no gate pass, but this screen has both and they are the real record of
 *  the hand-back, so they stay. */
export function WorkshopDelivery() {
  const [params] = useSearchParams()
  // Query-string navigation does not unmount the route. Reset the handover
  // draft with its job so another vehicle never inherits checks or mileage.
  return <DeliveryForJob key={params.get('id') ?? ''} />
}

function DeliveryForJob() {
  const { t, language, rtl } = usePreferences()
  /* Action-level RBAC (S3-3): the sign-off upload, the checklist PATCH and the
   * stage transition are all `jobcards:e` on the server. The capture and
   * complete controls are hidden, not disabled, from a role without it —
   * `stage.mayAdvance` still carries the live-API half of the check. */
  const { can } = useSession()
  const mayDeliver = can('jobcards', 'e')
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const stage = useJobStage()
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [odometerOut, setOdometerOut] = useState('')
  /* The reason a supervisor gave for recording a reading below the vehicle's
   * highest earlier one (CC-04). Empty until the server refuses a reading and
   * a supervisor says why it is lower — a replaced cluster, a reset meter, a
   * typo someone has checked. The server refuses the reading without it. */
  const [overrideReason, setOverrideReason] = useState('')
  const [completing, setCompleting] = useState(false)
  const [issuingPass, setIssuingPass] = useState(false)
  const updateSignoff = useUpdate('deliverySignoffs')

  const jobCardId = stage.job?._id ?? ''
  /* The reading the car arrived at, drawn beside the one it leaves at. */
  const checkInKm = stage.job?.odometerKm ?? null
  const signoffs = useCollection('deliverySignoffs', { filter: { jobCardId } })
  const signoff = ((signoffs.data ?? []) as readonly Signoff[])[0]
  const { src: signatureSrc } = useAuthenticatedMediaUrl(signoff?.url)

  /* The pass that lets this vehicle out of the yard (MM-09). One unspent
   * pass per job card: asking again returns the same one, so the customer
   * is never holding two codes. */
  const gatePasses = useCollection('gatePasses', { filter: { jobCardId } })
  const gatePass = ((gatePasses.data ?? []) as readonly GatePass[])[0]
  /* A pass that has expired is no longer spendable, so it does not stand in
   * the way of a fresh one. The server refuses the expired code at the
   * barrier; the desk reads the same fact from the row. */
  const passExpired = gatePass
    ? new Date(gatePass.expiresAt).getTime() <= Date.now()
    : false

  /* Pre-fill from whatever was already saved on the sign-off row (e.g. a
   * reload mid-checklist), without fighting the advisor's own edits once
   * they start ticking boxes. */
  useEffect(() => {
    if (!signoff) return
    setChecked((prev) =>
      Object.keys(prev).length > 0
        ? prev
        : Object.fromEntries(DELIVERY_CHECKS.map((c) => [c.label, Boolean(signoff.checklist?.[c.key])]))
    )
    setOdometerOut((prev) => (prev ? prev : signoff.odometerOut != null ? String(signoff.odometerOut) : ''))
  }, [signoff])

  /* Child rows are keyed by the server's ULID. Demo fixtures have no such
   * relation, so an absent id is a settled empty result, not a request for
   * every invoice. A live screen waits for its job before asking. */
  const hasJobCardId = Boolean(jobCardId)
  const invoices = useCollection(
    'invoices',
    { filter: { jobCardId } },
    { enabled: hasJobCardId },
  )
  const invoiceRows = (invoices.data ?? []) as readonly Invoice[]
  /* Phase 6: the approved estimates the invoice is raised from, here at the
   * desk rather than on a finance screen the advisor would have to find. */
  const estimates = useCollection('estimates', { filter: { jobCardId } })
  const invoice = invoiceRows[0]
  const hasInvoiceId = Boolean(invoice?._id)
  const lines = useCollection(
    'invoiceLines',
    { filter: { invoiceId: invoice?._id ?? '' } },
    { enabled: hasInvoiceId },
  )
  const lineRows = (lines.data ?? []) as readonly RowOf<'invoiceLines'>[]

  const estimateRows = (estimates.data ?? []) as readonly EstimateRow[]
  const billing = billingState(invoiceRows, estimateRows)
  const collection = collectionChip(invoiceRows)
  const invoiceLoading = invoices.isLoading || (Boolean(invoice) && lines.isLoading)
  /* A failed read of the invoice or its lines is not "no invoice yet" — and a
   * summary over lines that did not load would total to nothing (BLK-013 pack
   * U). Each read retries only itself. */
  const invoiceFailed = invoices.isError || (Boolean(invoice) && lines.isError)
  const invoiceError = invoices.error ?? lines.error
  const retryInvoice = () => {
    if (invoices.isError) void invoices.refetch()
    if (lines.isError) void lines.refetch()
  }

  const done = countChecked(DELIVERY_CHECKS, checked)
  const complete = done === DELIVERY_CHECKS.length

  async function completeDelivery() {
    if (!complete) {
      toast.show({
        title: t('Incomplete checklist'),
        description: `${done}/${DELIVERY_CHECKS.length} ${t('checks recorded')}`,
        error: true,
      })
      return
    }
    if (!signoff?._id) {
      toast.show({
        title: t('Signature required'),
        description: t('Capture the customer’s signature before completing delivery.'),
        error: true,
      })
      return
    }
    const odometerValue = odometerOut.trim() ? Number(odometerOut.trim()) : null
    if (odometerOut.trim() && (!Number.isInteger(odometerValue) || odometerValue! < 0)) {
      toast.show({
        title: t('Invalid odometer reading'),
        description: t('Enter a whole number of kilometres.'),
        error: true,
      })
      return
    }

    const checklist = {} as DeliverySignoffChecklist
    for (const c of DELIVERY_CHECKS) checklist[c.key] = Boolean(checked[c.label])

    setCompleting(true)
    try {
      await updateSignoff.mutateAsync({
        id: signoff._id,
        patch: asPatch<RowOf<'deliverySignoffs'>>({
          checklist,
          odometerOut: odometerValue,
          /* Only sent when a supervisor has written a reason: the server
           * refuses a reading below the vehicle's highest earlier one
           * otherwise, and the refusal names this field. */
          ...(overrideReason.trim() ? { odometerOverride: { reason: overrideReason.trim() } } : {}),
        }),
      })
    } catch (cause) {
      const message = cause instanceof RepositoryError ? cause.message : t('The checklist could not be saved.')
      toast.show({ title: t('Could not save'), description: message, error: true })
      setCompleting(false)
      return
    }
    setCompleting(false)

    /* Issuing the invoice already moved the card on (D-217), and payment plus
     * this sign-off may have closed it (D-218). Past delivery there is no
     * move left to ask for: the checklist was the last thing to save. */
    if (stage.job?.stage && stage.job.stage !== 'delivery') {
      toast.show({ title: t('Delivery checklist saved'), description: stage.job.id })
      navigate('/job-cards')
      return
    }

    await stage.advance('invoiced', {
      reason: 'vehicle delivered to customer',
      then: '/job-cards',
    })
  }

  async function issuePass() {
    if (!jobCardId) {
      toast.show({ title: t('Gate pass code required'), error: true })
      return
    }
    setIssuingPass(true)
    try {
      const issued = await issueGatePass(jobCardId)
      toast.show({
        title: t('Gate pass issued'),
        description: issued.code,
      })
      void gatePasses.refetch()
    } catch (cause) {
      /* The payment rule (D-221) refuses in both languages; the server's own
       * wording is shown in the reader's. */
      const message =
        cause instanceof RepositoryError
          ? (cause.messages ? (language === 'ar' ? cause.messages.ar : cause.messages.en) : cause.message)
          : t('The gate pass could not be issued.')
      toast.show({ title: t('Could not issue the gate pass'), description: message, error: true })
    } finally {
      setIssuingPass(false)
    }
  }

  const odometerInvalid = Boolean(odometerOut.trim()) && !/^\d{1,7}$/.test(odometerOut.trim())

  /* Audit H9: a card still at estimate (or anywhere before delivery) cannot be
   * handed over, and the server refuses the move — but the buttons used to
   * stand live and let the advisor find that out the hard way. Withheld here
   * with the reason beside them; null once the card reaches delivery, and for
   * a card already past it (invoiced, closed), where the checklist save is
   * still legitimate. */
  const notReached = stageNotReached(stage.job, 'delivery')

  /* Where the card stands on the billing rail. Closed is the card's own
   * stage. Paid / on account is reached once every invoice is settled, or
   * once a gate pass exists — the server issues one only on full payment or
   * for a garage that releases on account (D-221). Otherwise the desk is at
   * delivery and billing, the screen's own stage. */
  const railCurrent =
    stage.job?.stage === 'closed'
      ? 'Closed'
      : billing.settled || gatePass
        ? 'Paid / on account'
        : 'Delivery & billing'
  const jobCode = stage.job?.id
  const railHrefs = jobCode
    ? Object.fromEntries(
        Object.entries(RAIL_ROUTES).map(([key, route]) => [key, `${route}?id=${encodeURIComponent(jobCode)}`])
      )
    : RAIL_ROUTES

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        stage="Delivery"
        title="Vehicle Delivery"
        titleEn="Vehicle Delivery"
        dual
        job={stage.job}
        rail={<WorkflowStepper stages={BILLING_RAIL} current={railCurrent} hrefs={railHrefs} />}
        meta={
          <span className="flex flex-wrap items-center gap-2">
            {invoice ? (
              <>
                <MonoId id={invoice.id} />
                {/* Payment state at a glance: paid is finished blue, partial in
                  * progress, unpaid neutral, overdue attention — each with its word. */}
                <StatusChip tone={toneOf(invoice.status)}>{t(invoice.status)}</StatusChip>
              </>
            ) : null}
            {isMobile ? null : (
              <Button variant="secondary" onClick={() => window.print()}>
                <Icon name="Printer" size={16} />
                {t('Print Delivery Note')}
              </Button>
            )}
          </span>
        }
      />

      <StageNotice stage={stage} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <StagePanel icon="Receipt" title="Invoice">
            {invoiceLoading ? (
              <Loading label={t('Loading invoice...')} />
            ) : invoiceFailed ? (
              <ErrorState
                title={t('The invoice could not be loaded')}
                description={invoiceError?.message}
                onRetry={retryInvoice}
              />
            ) : !invoice ? (
              <EmptyState
                icon="ReceiptText"
                title={t('No invoice yet')}
                description={t('No invoice is linked to this job card yet.')}
              />
            ) : (
              <InvoicePreview invoice={invoice} lines={lineRows} />
            )}
          </StagePanel>

          <StagePanel
            icon="ListChecks"
            title="Delivery Checklist"
            /* The board's count in the heading — ticked over stored checks. */
            action={
              <span dir="ltr" className="font-mono text-sm font-semibold text-salis-blue">
                {done} / {DELIVERY_CHECKS.length}
              </span>
            }
          >
            <Checklist
              items={DELIVERY_CHECKS}
              checked={checked}
              onToggle={(label) => setChecked((prev) => ({ ...prev, [label]: !prev[label] }))}
              dual
            />
          </StagePanel>

          <StagePanel icon="Gauge" title="Odometer at Delivery">
            {/* The board's strip: where the car came in beside where it leaves. */}
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex min-w-[140px] flex-1 flex-col gap-1.5">
                <BiLabel label="At Check-In" size="sm" />
                <span dir="ltr" className="flex min-h-11 items-center font-mono text-base font-bold text-heading">
                  {checkInKm != null ? formatKm(checkInKm) : NOT_RECORDED}
                </span>
              </div>
              <Icon name={rtl ? 'ArrowLeft' : 'ArrowRight'} size={16} className="mt-9 flex-shrink-0 text-muted" />
              <div className="flex min-w-[180px] flex-1 flex-col gap-1.5">
                <label htmlFor="odometer-out" className="text-heading">
                  <BiLabel label="At Delivery" size="sm" />
                </label>
                <Input
                  id="odometer-out"
                  value={odometerOut}
                  onChange={(e) => setOdometerOut(e.target.value)}
                  dir="ltr"
                  inputMode="numeric"
                  invalid={odometerInvalid}
                  aria-invalid={odometerInvalid || undefined}
                  aria-describedby="odometer-out-help"
                  className="font-mono"
                  trailing={<span dir="ltr" translate="no" className="font-mono text-xs font-semibold text-muted">km</span>}
                />
                {odometerInvalid ? (
                  <span id="odometer-out-help" className="flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
                    <Icon name="AlertTriangle" size={14} className="flex-shrink-0" />
                    {t('Enter a whole number of kilometres.')}
                  </span>
                ) : (
                  <span id="odometer-out-help" className="text-xs text-muted">
                    {t('Optional. The reading as the car leaves, in whole kilometres.')}
                  </span>
                )}
              </div>
            </div>
            {/* A reading below the vehicle's highest earlier one is a rollback:
             * the server refuses it unless a supervisor gives a reason. The
             * field sits under the reading it explains, so the advisor reads
             * them together. */}
            <div className="flex flex-col gap-1.5 border-0 border-t border-solid border-border pt-4">
              <label htmlFor="odometer-override" className="text-sm font-semibold text-heading">
                {t('Supervisor override reason')}
              </label>
              <Input
                id="odometer-override"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                maxLength={500}
                aria-describedby="odometer-override-help"
              />
              <p id="odometer-override-help" className="m-0 text-xs text-muted">
                {t('Only if the reading is lower than the vehicle’s last one.')}{' '}
                {t('A reading lower than the vehicle’s highest earlier reading is refused without a supervisor’s reason.')}
              </p>
            </div>
          </StagePanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <StagePanel
            icon="CreditCard"
            title="Collect payment"
            action={collection ? <StatusChip tone={collection.tone}>{t(collection.label)}</StatusChip> : undefined}
          >
            {estimates.isError ? (
              <ErrorState
                title={t('The estimates could not be loaded')}
                description={estimates.error?.message}
                onRetry={() => void estimates.refetch()}
              />
            ) : invoices.isLoading ? (
              <Loading label={t('Loading invoice...')} />
            ) : invoices.isError ? (
              <ErrorState
                title={t('The invoice could not be loaded')}
                description={invoices.error?.message}
                onRetry={() => void invoices.refetch()}
              />
            ) : jobCardId ? (
              <DeliveryBilling
                invoices={invoiceRows}
                estimates={estimateRows}
                onChanged={() => {
                  stage.reload()
                  void gatePasses.refetch()
                }}
              />
            ) : (
              <p className="m-0 text-sm text-muted">{t('No approved estimate on this job card to invoice yet.')}</p>
            )}
          </StagePanel>

          <StagePanel icon="PenTool" title="Customer Signature">
            {signoffs.isLoading ? (
              <Loading label={t('Loading signature...')} />
            ) : signoffs.isError ? (
              <ErrorState
                title={t('The signature could not be loaded')}
                description={signoffs.error?.message}
                onRetry={() => void signoffs.refetch()}
              />
            ) : !signoff ? (
              <EmptyState
                icon="PenTool"
                title={t('No signature captured yet')}
                description={t('The customer needs to sign before delivery can be completed.')}
                action={
                  mayDeliver ? (
                    <Button
                      variant="secondary"
                      onClick={() => navigate(`/workshop-signature?id=${encodeURIComponent(stage.job?.id ?? '')}`)}
                    >
                      {t('Capture Signature')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="flex items-center gap-3">
                {signatureSrc ? (
                  <img
                    src={signatureSrc}
                    alt={t('Customer signature')}
                    className="h-16 w-32 flex-shrink-0 rounded-md border border-border bg-inset object-contain"
                  />
                ) : null}
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-sm font-semibold text-heading">{signoff.signedByName}</span>
                  <span className="font-mono text-xs text-muted" dir="ltr">
                    {formatDate(signoff.agreedAt, language, DATE_TIME)}
                  </span>
                  <StatusChip tone="done" icon={<Icon name="Check" size={12} />}>{t('Signed')}</StatusChip>
                </div>
              </div>
            )}
          </StagePanel>

          {/* The QR gate pass (MM-09): the code the customer shows at the
           * barrier, as a scannable QR image (`GatePassQr`) beside the same
           * code printed large and in mono — the text is what the customer
           * reads out or photographs if the image cannot be drawn. */}
          <StagePanel
            icon="QrCode"
            title="Gate Pass"
            tint={!gatePass && billing.payable.length > 0 ? 'orange' : undefined}
            action={
              !gatePass && billing.payable.length > 0 ? (
                <StatusChip tone="attention">{t('Awaiting payment')}</StatusChip>
              ) : undefined
            }
          >
            {gatePasses.isLoading ? (
              <Loading label={t('Loading gate pass...')} />
            ) : gatePasses.isError ? (
              <ErrorState
                title={t('The gate pass could not be loaded')}
                description={gatePasses.error?.message}
                onRetry={() => void gatePasses.refetch()}
              />
            ) : gatePass ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <GatePassQr code={gatePass.code} size={112} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="m-0 font-mono text-lg font-bold text-heading" dir="ltr">
                      {gatePass.code}
                    </p>
                    {gatePass.status === 'used' ? (
                      <StatusChip tone="done">{t('Released')}</StatusChip>
                    ) : passExpired ? (
                      <StatusChip tone="attention">{t('Expired')}</StatusChip>
                    ) : (
                      <StatusChip tone="progress">{t('Waiting at the gate')}</StatusChip>
                    )}
                    <p className="m-0 font-mono text-xs text-muted" dir="ltr">
                      {gatePass.status === 'used'
                        ? formatDate(gatePass.usedAt ?? '', language, DATE_TIME)
                        : formatDate(gatePass.expiresAt, language, DATE_TIME)}
                    </p>
                    <p className="m-0 text-xs text-muted">
                      {gatePass.status === 'used' ? t('Released') : t('Expires')}
                      {' · '}
                      {t('Show this code to the guard at the gate.')}
                    </p>
                  </div>
                </div>
                {/* A pass that was spent (or that expired) does not block a new
                 * one: the car is at the barrier and needs a live code. */}
                {mayDeliver && (gatePass.status === 'used' || passExpired) ? (
                  <Button
                    variant="secondary"
                    onClick={() => void issuePass()}
                    loading={issuingPass}
                    disabled={notReached !== null}
                  >
                    <Icon name="QrCode" size={16} />
                    {t('Issue Gate Pass')}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="m-0 text-sm text-muted">
                  {t('Issue a pass the customer shows at the gate to collect the vehicle.')}
                </p>
                <p className="m-0 text-xs text-muted">
                  {t('The pass is issued once the invoice is paid in full, unless this garage releases vehicles on account.')}
                </p>
                {/* Audit H9: a card that has not reached delivery has no
                  * vehicle to release — the button waits, and says why. */}
                <StageGateNote notReached={notReached} />
                {mayDeliver ? (
                  <Button
                    variant="secondary"
                    className="self-start"
                    onClick={() => void issuePass()}
                    loading={issuingPass}
                    disabled={notReached !== null}
                  >
                    <Icon name="QrCode" size={16} />
                    {t('Issue Gate Pass')}
                  </Button>
                ) : null}
              </div>
            )}
          </StagePanel>
        </div>
      </div>

      <StageActions
        note={
          !mayDeliver
            ? t('Your role does not hold edit on job cards, or no API is configured — this screen cannot complete a delivery.')
            : notReached
              ? <StageGateNote notReached={notReached} />
              : billing.invoicing
                ? t('The invoice is still to be raised or issued.')
                : undefined
        }
        primary={
          mayDeliver ? (
            <Button
              size="lg"
              /* One orange action at a time: while the invoice is still to
               * raise or issue, that is the next step (the board's «إصدار
               * الفاتورة»), and the hand-over waits in secondary. */
              variant={billing.invoicing ? 'secondary' : 'primary'}
              className={isMobile ? 'flex-1' : 'min-w-[240px]'}
              onClick={() => void completeDelivery()}
              loading={completing || stage.status === 'saving'}
              disabled={notReached !== null || (stageBusy(stage) && stage.status !== 'saving')}
            >
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Complete Delivery" ar="تسليم المركبة" inline />
            </Button>
          ) : (
            /* The action stays visible and disabled rather than vanishing: a
             *  reader who cannot act still learns the action exists and that
             *  their role — not the work — is what withholds it. */
            <Button size="lg" variant="primary" className={isMobile ? 'flex-1' : 'min-w-[240px]'} disabled>
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Complete Delivery" ar="تسليم المركبة" inline />
            </Button>
          )
        }
      />
    </div>
  )
}
