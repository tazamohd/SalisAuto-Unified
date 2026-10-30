import { useEffect, useState } from 'react'
import { DATE_TIME, formatDate } from '@/lib/format'
import { useNavigate } from 'react-router'
import { BackLink } from '@/components/ui/BackLink'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Money, SummaryRow, parseSar } from '@/components/ui/Money'
import { Panel } from '@/components/ui/FieldGrid'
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
import { StageNotice, stageBusy } from './StageNotice'
import { useJobStage } from './useJobStage'
import { issueGatePass } from './gate-pass-api'
import { GatePassQr } from './GatePassQr'
import { DeliveryBilling } from './DeliveryBilling'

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
 *  captured signature is refused outright: a hand-off record with no
 *  signature on it isn't one. */
export function WorkshopDelivery() {
  const { t, language } = usePreferences()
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

  const invoices = useCollection('invoices', { filter: { jobCardId } })
  const invoiceRows = (invoices.data ?? []) as readonly Invoice[]
  /* Phase 6: the approved estimates the invoice is raised from, here at the
   * desk rather than on a finance screen the advisor would have to find. */
  const estimates = useCollection('estimates', { filter: { jobCardId } })
  const invoice = invoiceRows[0]
  const lines = useCollection('invoiceLines', { filter: { invoiceId: invoice?._id ?? '' } })
  const lineRows = (lines.data ?? []) as readonly RowOf<'invoiceLines'>[]

  // `unit` is already SAR (`sarNumber(row.unitPriceHalalas)`), same field
  // WorkshopQC reads — a per-row total is a display-only `qty × unit`.
  const partsTotal = lineRows.filter((l) => l.kind !== 'labour').reduce((sum, l) => sum + l.qty * l.unit, 0)
  const labourTotal = lineRows.filter((l) => l.kind === 'labour').reduce((sum, l) => sum + l.qty * l.unit, 0)
  const vat = invoice?.taxHalalas != null ? invoice.taxHalalas / 100 : 0
  const grandTotal = invoice?.totalHalalas != null ? invoice.totalHalalas / 100 : invoice ? parseSar(invoice.amount) : 0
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

  return (
    <div className="flex max-w-[1200px] flex-col gap-6">
      <BackLink to="/job-cards" label="Back to Job Cards" />

      <PageHeader
        icon="Car"
        title={t('Vehicle Delivery')}
        subtitle={<span dir="ltr">{stage.job ? `${stage.job.id} · ${stage.job.veh}` : '—'}</span>}
        compact={isMobile}
      />

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel
            icon="ListChecks"
            title={t('Delivery Checklist')}
            action={
              <span className="font-mono text-[11px] font-semibold text-muted">
                {done}/{DELIVERY_CHECKS.length}
              </span>
            }
          >
            <Checklist
              items={DELIVERY_CHECKS}
              checked={checked}
              onToggle={(label) => setChecked((prev) => ({ ...prev, [label]: !prev[label] }))}
            />
          </Panel>

          <Panel icon="PenTool" title={t('Customer Signature')}>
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
                      size="sm"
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
                    className="h-[54px] w-[100px] flex-shrink-0 rounded border border-border bg-inset object-contain"
                  />
                ) : null}
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[13px] font-semibold text-heading">{signoff.signedByName}</span>
                  <span className="text-[11px] text-muted" dir="ltr">
                    {formatDate(signoff.agreedAt, language, DATE_TIME)}
                  </span>
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel icon="Receipt" title={t('Invoice Summary')}>
            {invoiceLoading ? (
              <Loading label={t('Loading invoice...')} />
            ) : invoiceFailed ? (
              <ErrorState
                title={t('The invoice could not be loaded')}
                description={invoiceError?.message}
                onRetry={retryInvoice}
              />
            ) : (
              <div className="flex flex-col gap-3">
                {!invoice ? (
                  <EmptyState
                    icon="ReceiptText"
                    title={t('No invoice yet')}
                    description={t('No invoice is linked to this job card yet.')}
                  />
                ) : (
                  <div className="flex flex-col gap-2">
                    <SummaryRow label={t('Parts')} sar={partsTotal} />
                    <SummaryRow label={t('Labor')} sar={labourTotal} />
                    <SummaryRow label={t('VAT (15%)')} sar={vat} />
                    <div className="flex justify-between border-t border-border pt-2 text-lg font-extrabold text-heading">
                      <span>{t('Grand Total')}</span>
                      <Money sar={grandTotal} className="font-extrabold" />
                    </div>
                  </div>
                )}
                {estimates.isError ? (
                  <ErrorState
                    title={t('The estimates could not be loaded')}
                    description={estimates.error?.message}
                    onRetry={() => void estimates.refetch()}
                  />
                ) : jobCardId ? (
                  <DeliveryBilling
                    invoices={invoiceRows}
                    estimates={(estimates.data ?? []) as readonly EstimateRow[]}
                    onChanged={() => {
                      stage.reload()
                      void gatePasses.refetch()
                    }}
                  />
                ) : null}
              </div>
            )}
          </Panel>

          <Panel icon="Gauge" title={t('Odometer at Delivery')}>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="odometer-out"
                className="font-action text-[11px] font-medium text-heading"
              >
                {t('Reading (km)')}
              </label>
              <Input
                id="odometer-out"
                value={odometerOut}
                onChange={(e) => setOdometerOut(e.target.value)}
                dir="ltr"
                inputMode="numeric"
                inputSize="sm"
                className="font-mono"
                placeholder="0"
              />
            </div>
            {/* A reading below the vehicle's highest earlier one is a rollback:
             * the server refuses it unless a supervisor gives a reason. The
             * field sits under the reading it explains, so the advisor reads
             * them together. */}
            <div className="mt-3 flex flex-col gap-1 border-0 border-t border-solid border-border pt-3">
              <label
                htmlFor="odometer-override"
                className="font-action text-[11px] font-medium text-heading"
              >
                {t('Supervisor override reason')}
              </label>
              <Input
                id="odometer-override"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                maxLength={500}
                placeholder={t('Only if the reading is lower than the vehicle’s last one.')}
                aria-label={t('Supervisor override reason')}
              />
              <p className="m-0 text-[11px] text-muted">
                {t('A reading lower than the vehicle’s highest earlier reading is refused without a supervisor’s reason.')}
              </p>
            </div>
          </Panel>

          {/* The QR gate pass (MM-09): the code the customer shows at the
           * barrier, as a scannable QR image (`GatePassQr`) beside the same
           * code printed large and in mono — the text is what the customer
           * reads out or photographs if the image cannot be drawn. */}
          <Panel icon="QrCode" title={t('Gate Pass')}>
            {gatePasses.isLoading ? (
              <Loading label={t('Loading gate pass...')} />
            ) : gatePasses.isError ? (
              <ErrorState
                title={t('The gate pass could not be loaded')}
                description={gatePasses.error?.message}
                onRetry={() => void gatePasses.refetch()}
              />
            ) : gatePass ? (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-start gap-3">
                  <GatePassQr code={gatePass.code} size={96} />
                  <div className="min-w-0">
                    <p className="font-mono text-[15px] font-bold text-heading" dir="ltr">
                      {gatePass.code}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {gatePass.status === 'used'
                        ? t('Released') + ' · ' + formatDate(gatePass.usedAt ?? '', language, DATE_TIME)
                        : t('Expires') + ' ' + formatDate(gatePass.expiresAt, language, DATE_TIME)}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {t('Show this code to the guard at the gate.')}
                    </p>
                  </div>
                </div>
                {/* A pass that was spent (or that expired) does not block a new
                 * one: the car is at the barrier and needs a live code. */}
                {mayDeliver && (gatePass.status === 'used' || passExpired) ? (
                  <Button size="sm" onClick={() => void issuePass()} disabled={issuingPass}>
                    <Icon name="QrCode" size={16} />
                    {issuingPass ? t('Issuing...') : t('Issue Gate Pass')}
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-[12.5px] text-muted">
                  {t('Issue a pass the customer shows at the gate to collect the vehicle.')}
                </p>
                <p className="text-[11.5px] text-muted">
                  {t('The pass is issued once the invoice is paid in full, unless this garage releases vehicles on account.')}
                </p>
                {mayDeliver ? (
                  <Button size="sm" onClick={() => void issuePass()} disabled={issuingPass}>
                    <Icon name="QrCode" size={16} />
                    {issuingPass ? t('Issuing...') : t('Issue Gate Pass')}
                  </Button>
                ) : null}
              </div>
            )}
          </Panel>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" size="lg" className="border-border-strong text-body" onClick={() => window.print()}>
          <Icon name="Printer" size={16} />
          {t('Print Delivery Note')}
        </Button>
        {mayDeliver ? (
          <Button size="lg" onClick={() => void completeDelivery()} disabled={stageBusy(stage) || completing}>
            <Icon name="CheckCircle" size={16} />
            {completing || stage.status === 'saving' ? t('Saving...') : t('Complete Delivery')}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
