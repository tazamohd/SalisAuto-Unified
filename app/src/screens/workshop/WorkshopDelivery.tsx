/* Design: project/finance-flow/JobBilling.dc.html for the money, and
 * project/workshop-flow/Delivery.dc.html for the handover beside it. */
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
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceStanding } from '@/screens/finance/invoice-status'
import { useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import type { DeliverySignoffChecklist, EstimateRow, InvoiceRow } from '@/data/repository'
import { DELIVERY_HANDOVER_CHECKS, isOwnWorkScope } from '@contract'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { asPatch } from '@/screens/registry/writes'
import { ChosenJob } from './ChosenJob'
import { StageNotice, stageBusy } from './StageNotice'
import { StageActions, StageHeader, StagePanel } from './StageFrame'
import { useJobStage } from './useJobStage'
import { issueGatePass } from './gate-pass-api'
import { GatePassQr } from './GatePassQr'
import { serverMessage } from './delivery-api'
import { DeliveryBilling, billingState, collectionChip } from './DeliveryBilling'
import { DeliveryInvoice } from './DeliveryInvoice'
import { HandoverChecklist, countHandoverChecks, type HandoverChecks } from './HandoverChecklist'
import { ClearSignature, SignatureField, useHandoverSignature } from './HandoverSignature'
import { NextServicePanel } from './NextServicePanel'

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

type Signoff = RowOf<'deliverySignoffs'>

/** A value nobody wrote down. The house mark for "not recorded" — never a
 *  reading of zero, which is a number an odometer can really show. */
const NOT_RECORDED = '—'

/** The pass that lets this vehicle out of the yard (MM-09). */
type GatePass = RowOf<'gatePasses'>

/** Stage 6 — hand the vehicle back and close the job (Sprint 2, P0 backlog
 *  item 4).
 *
 *  Two boards meet here. `JobBilling` draws the money: the invoices raised for
 *  this card with their lines, what is collected and how, and the gate pass.
 *  `Delivery` draws the handover: the amount due, the six checks, the vehicle's
 *  next service, and the customer signing in place under the sentence they
 *  confirm.
 *
 *  The checks and the odometer are held here while the advisor works through
 *  them, then saved onto the `deliverySignoffs` row the signature created, the
 *  moment before the stage advances. Completing delivery without a captured
 *  signature is refused outright: a hand-off record with no signature on it is
 *  not one. Signing in place also means nothing ticked is lost on the way to
 *  another page and back.
 *
 *  The odometer strip (CC-04) and the gate pass (MM-09) are on neither
 *  `Delivery` artboard and stay: they are real controls on the hand-back. A
 *  card opened without a check-in reading shows the not-recorded dash. */
export function WorkshopDelivery() {
  const [params] = useSearchParams()
  // Query-string navigation does not unmount the route. Reset the handover
  // draft with its job so another vehicle never inherits checks or mileage.
  return (
    <ChosenJob screen="delivery">
      <DeliveryForJob key={params.get('id') ?? ''} />
    </ChosenJob>
  )
}

function DeliveryForJob() {
  const { t, language, rtl } = usePreferences()
  /* Action-level RBAC (S3-3): the sign-off upload, the checklist PATCH and the
   * stage transition are all `jobcards:e` on the server. The capture and
   * complete controls are hidden, not disabled, from a role without it —
   * `stage.ready` still carries the live-API half of the check. */
  const { can, roleMeta } = useSession()
  const mayDeliver = can('jobcards', 'e')
  /* The gate pass is the desk's: the server refuses it to a technician. */
  const mayIssuePass = mayDeliver && !isOwnWorkScope(roleMeta.scope)
  const isMobile = useIsMobile()
  const toast = useToast()
  const navigate = useNavigate()
  const stage = useJobStage()
  const [checked, setChecked] = useState<HandoverChecks>({})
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
  /* Child rows are keyed by the server's ULID, so every read here waits for the
   * card. Until it has loaded, a read that has not been asked is not an empty
   * answer (`settling`); a demo card has no ULID, and its absence is settled. */
  const hasJobCardId = Boolean(jobCardId)
  const settling = stage.loading
  const signoffs = useCollection('deliverySignoffs', { filter: { jobCardId } }, { enabled: hasJobCardId })
  const signoff = ((signoffs.data ?? []) as readonly Signoff[])[0]
  const { src: signatureSrc } = useAuthenticatedMediaUrl(signoff?.url ?? undefined)

  /* Signing a paid card closes it (D-218), so the screen reads the card again
   * with the sign-off; `HandoverSignature` does both. */
  const signature = useHandoverSignature(stage, () => undefined)

  /* The pass that lets this vehicle out of the yard (MM-09). One unspent
   * pass per job card: asking again returns the same one, so the customer
   * is never holding two codes. */
  const gatePasses = useCollection('gatePasses', { filter: { jobCardId } }, { enabled: hasJobCardId })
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
        : Object.fromEntries(DELIVERY_HANDOVER_CHECKS.map((key) => [key, Boolean(signoff.checklist?.[key])]))
    )
    setOdometerOut((prev) => (prev ? prev : signoff.odometerOut != null ? String(signoff.odometerOut) : ''))
  }, [signoff])

  const invoices = useCollection(
    'invoices',
    { filter: { jobCardId } },
    { enabled: hasJobCardId },
  )
  const invoiceRows = (invoices.data ?? []) as readonly InvoiceRow[]
  /* Phase 6: the approved estimates the invoice is raised from, here at the
   * desk rather than on a finance screen the advisor would have to find. */
  const estimates = useCollection('estimates', { filter: { jobCardId } }, { enabled: hasJobCardId })
  const estimateRows = (estimates.data ?? []) as readonly EstimateRow[]
  const billing = billingState(invoiceRows, estimateRows)
  const collection = collectionChip(invoiceRows)
  const invoiceLoading = settling || invoices.isLoading

  const done = countHandoverChecks(checked)
  const complete = done === DELIVERY_HANDOVER_CHECKS.length

  async function completeDelivery() {
    if (!complete) {
      toast.show({
        title: t('Incomplete checklist'),
        description: `${done}/${DELIVERY_HANDOVER_CHECKS.length} ${t('checks recorded')}`,
        error: true,
      })
      return
    }
    if (!signoff?._id) {
      toast.show({
        title: t('Signature required'),
        description: signature.pad.hasInk
          ? t('Confirm the customer’s signature first.')
          : t('Capture the customer’s signature before completing delivery.'),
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

    const checklist = Object.fromEntries(DELIVERY_HANDOVER_CHECKS.map((key) => [key, Boolean(checked[key])]))

    setCompleting(true)
    try {
      await updateSignoff.mutateAsync({
        id: signoff._id,
        patch: asPatch<RowOf<'deliverySignoffs'>>({
          checklist: checklist as unknown as DeliverySignoffChecklist,
          odometerOut: odometerValue,
          /* Only sent when a supervisor has written a reason: the server
           * refuses a reading below the vehicle's highest earlier one
           * otherwise, and the refusal names this field. */
          ...(overrideReason.trim() ? { odometerOverride: { reason: overrideReason.trim() } } : {}),
        }),
      })
    } catch (cause) {
      toast.show({
        title: t('Could not save'),
        description: serverMessage(cause, language, t('The checklist could not be saved.')),
        error: true,
      })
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
      toast.show({
        title: t('Could not issue the gate pass'),
        description: serverMessage(cause, language, t('The gate pass could not be issued.')),
        error: true,
      })
    } finally {
      setIssuingPass(false)
    }
  }

  const odometerInvalid = Boolean(odometerOut.trim()) && !/^\d{1,7}$/.test(odometerOut.trim())

  /* What «Complete Delivery» asks the server for, which is not always a move.
   * On a card still at delivery it is the hand-over, `delivery -> invoiced`.
   * Past that, `completeDelivery` asks for no move at all - issuing the invoice
   * moved the card on (D-217) and payment plus the sign-off may have closed it
   * (D-218), so the checklist and the outgoing odometer are the last things
   * left to save. Gating that on a move left the advisor unable to save them:
   * `closed` is the end of the rail and has no next stage, so a gate keyed on
   * the next stage refused every role. */
  const completeTarget = stage.job?.stage === 'delivery' ? 'invoiced' : null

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

  /* The phone board puts paying straight under the invoice; a desk has it at the
   * top of the side column. The signature stays in the side column on both, so
   * turning a tablet does not remount the pad and lose what was drawn. */
  const collectPanel = (
    <StagePanel
      icon="CreditCard"
      title="Collect payment"
      dual
      action={collection ? <StatusChip tone={collection.tone}>{t(collection.label)}</StatusChip> : undefined}
    >
      {estimates.isError ? (
        <ErrorState
          title={t('The estimates could not be loaded')}
          description={estimates.error?.message}
          onRetry={() => void estimates.refetch()}
        />
      ) : invoiceLoading || estimates.isLoading ? (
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
  )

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
            {/* Payment state at a glance: paid is finished blue, partial in
              * progress, unpaid neutral, overdue attention — each with its word. */}
            {invoiceRows.map((invoice) => (
              <span key={invoice._id ?? invoice.id} className="flex items-center gap-2">
                <MonoId id={invoice.id} />
                <StatusChip tone={toneOf(invoiceStanding(invoice).status)}>{t(invoiceStanding(invoice).label)}</StatusChip>
              </span>
            ))}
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
          <StagePanel icon="Receipt" title="Invoice" dual>
            {invoiceLoading ? (
              <Loading label={t('Loading invoice...')} />
            ) : invoices.isError ? (
              <ErrorState
                title={t('The invoice could not be loaded')}
                description={invoices.error?.message}
                onRetry={() => void invoices.refetch()}
              />
            ) : invoiceRows.length === 0 ? (
              <EmptyState
                icon="ReceiptText"
                title={t('No invoice yet')}
                description={t('No invoice is linked to this job card yet.')}
              />
            ) : (
              <div className="flex flex-col gap-8">
                {invoiceRows.map((invoice, index) => (
                  <DeliveryInvoice
                    key={invoice._id ?? invoice.id}
                    invoice={invoice}
                    ledgerNote={index === invoiceRows.length - 1}
                  />
                ))}
              </div>
            )}
          </StagePanel>

          {isMobile ? collectPanel : null}

          <HandoverChecklist
            checked={checked}
            belongings={stage.job?.belongings ?? []}
            onToggle={(key) => setChecked((prev) => ({ ...prev, [key]: !prev[key] }))}
          />

          <StagePanel icon="Gauge" title="Odometer at Delivery" dual>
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
                <div dir="ltr">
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
                </div>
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
          {isMobile ? null : collectPanel}

          <NextServicePanel vehicleId={stage.job?.vehicleId} />

          <StagePanel
            icon="PenTool"
            title="Customer Signature"
            dual
            action={mayDeliver && !signoff && !signoffs.isLoading && !signoffs.isError && !settling ? <ClearSignature signature={signature} /> : undefined}
          >
            {settling || signoffs.isLoading ? (
              <Loading label={t('Loading signature...')} />
            ) : signoffs.isError ? (
              <ErrorState
                title={t('The signature could not be loaded')}
                description={signoffs.error?.message}
                onRetry={() => void signoffs.refetch()}
              />
            ) : !signoff ? (
              mayDeliver ? (
                <>
                  <SignatureField signature={signature} />
                  <Button
                    variant="secondary"
                    className="self-start"
                    onClick={() => void signature.confirm()}
                    loading={signature.submitting}
                    disabled={!signature.mayConfirm || !signature.pad.hasInk}
                  >
                    <Icon name="PenTool" size={16} />
                    {t('Confirm Signature')}
                  </Button>
                </>
              ) : (
                <EmptyState
                  icon="PenTool"
                  title={t('No signature captured yet')}
                  description={t('The customer needs to sign before delivery can be completed.')}
                />
              )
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
            dual
            tint={!gatePass && billing.payable.length > 0 ? 'orange' : undefined}
            action={
              !gatePass && billing.payable.length > 0 ? (
                <StatusChip tone="attention">{t('Awaiting payment')}</StatusChip>
              ) : undefined
            }
          >
            {settling || gatePasses.isLoading ? (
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
                {mayIssuePass && (gatePass.status === 'used' || passExpired) ? (
                  <Button variant="secondary" onClick={() => void issuePass()} loading={issuingPass}>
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
                {mayIssuePass ? (
                  <Button variant="secondary" className="self-start" onClick={() => void issuePass()} loading={issuingPass}>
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
              disabled={stageBusy(stage, completeTarget) && stage.status !== 'saving'}
            >
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Complete Delivery" ar="تسليم المركبة" inline subClassName="text-current" />
            </Button>
          ) : (
            /* The action stays visible and disabled rather than vanishing: a
             *  reader who cannot act still learns the action exists and that
             *  their role — not the work — is what withholds it. */
            <Button size="lg" variant="primary" className={isMobile ? 'flex-1' : 'min-w-[240px]'} disabled>
              <Icon name="CheckCircle" size={18} />
              <Bilingual en="Complete Delivery" ar="تسليم المركبة" inline subClassName="text-current" />
            </Button>
          )
        }
      />
    </div>
  )
}
