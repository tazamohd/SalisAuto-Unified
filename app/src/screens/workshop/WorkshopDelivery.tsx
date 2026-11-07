import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Icon } from '@/components/ui/Icon'
import { Button } from '@/components/ui/Button'
import { parseSar } from '@/components/ui/Money'
import { WorkflowStepper, WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { RepositoryError, type DeliverySignoffChecklist, type EstimateRow } from '@/data/repository'
import { useAuthenticatedMediaUrl } from '@/data/useAuthenticatedMedia'
import { asPatch } from '@/screens/registry/writes'
import { StageNotice, stageBusy } from './StageNotice'
import { useJobStage } from './useJobStage'
import { issueGatePass } from './gate-pass-api'
import { DeliveryBilling } from './DeliveryBilling'
import { StageSegments } from './stage-chrome'
import { railIndexFor } from './stages'
import {
  GatePassSection,
  HandoverChecklist,
  InvoiceSection,
  NextServicePanel,
  OdometerSection,
  SignatureSection,
  type HandoverItem,
} from './delivery-parts'

type ChecklistKey = 'customerNotified' | 'keysReturned' | 'documentsReady' | 'invoiceAttached' | 'cleaned' | 'qualityCheck'

/** The six checks the sign-off row stores (`DeliverySignoffChecklist`).
 *
 *  THE BOARDS DRAW A DIFFERENT SIX: customer notified, work explained, old
 *  parts handed over, belongings returned, final walk-around, keys handed
 *  over. Two of those are stored here (notified, keys); the other four have
 *  no column, and the stored `documentsReady`, `invoiceAttached`, `cleaned`
 *  and `qualityCheck` have no row on the board. Ticking a box that saves
 *  nothing is a false record on a hand-off document, so the stored six stay,
 *  in the board's layout. Recorded in WAVE-0 as an owner question. */
const DELIVERY_CHECKS: readonly (HandoverItem & { key: ChecklistKey })[] = [
  { label: 'Customer Notified', key: 'customerNotified' },
  { label: 'Keys Returned', key: 'keysReturned' },
  { label: 'Documents Ready', key: 'documentsReady' },
  { label: 'Invoice Attached', key: 'invoiceAttached' },
  { label: 'Cleaned', key: 'cleaned' },
  { label: 'Quality Check', key: 'qualityCheck' },
]

/** The live invoice row carries the VAT split the server computed from its
 *  lines (F-029); the fixture row carries only the pre-formatted `amount`. */
type Invoice = RowOf<'invoices'> & {
  _id?: string
  taxHalalas?: number
  totalHalalas?: number
}

type Signoff = RowOf<'deliverySignoffs'>
type VehicleRow = RowOf<'vehicles'> & { _id?: string }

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

  /* The boards name the plate in the header and read the vehicle's next
   * service. Neither is on the job row: the vehicle is read off its own
   * record, searched by the customer's name and matched exactly the way
   * `WorkshopEstimate` does it, and absent when the lookup does not answer. */
  const job = stage.job
  const vehicles = useCollection(
    'vehicles',
    { q: job?.cust ?? '', pageSize: MAX_PAGE_SIZE },
    { enabled: Boolean(job?.cust) }
  )
  const vehicle = ((vehicles.data ?? []) as readonly VehicleRow[]).find(
    (row) => row.make === job?.veh && row.owner === job?.cust
  )

  const done = DELIVERY_CHECKS.filter((c) => checked[c.label]).length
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

  const billing =
    estimates.isError ? (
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
    ) : null

  const panels = (compact: boolean) => ({
    invoice: (
      <InvoiceSection
        invoice={invoice}
        partsTotal={partsTotal}
        labourTotal={labourTotal}
        vat={vat}
        grandTotal={grandTotal}
        loading={invoiceLoading}
        error={invoiceFailed ? invoiceError : null}
        onRetry={retryInvoice}
        billing={billing}
        empty={
          <EmptyState
            icon="ReceiptText"
            title={t('No invoice yet')}
            description={t('No invoice is linked to this job card yet.')}
          />
        }
        compact={compact}
      />
    ),
    checklist: (
      <HandoverChecklist
        items={DELIVERY_CHECKS}
        checked={checked}
        onToggle={(label) => setChecked((prev) => ({ ...prev, [label]: !prev[label] }))}
        done={done}
        compact={compact}
      />
    ),
    nextService: <NextServicePanel vehicleId={vehicle?._id} mayView={can('vehicles', 'v')} compact={compact} />,
    signature: (
      <SignatureSection
        loading={signoffs.isLoading}
        error={signoffs.isError ? signoffs.error : null}
        onRetry={() => void signoffs.refetch()}
        signoff={signoff}
        signatureSrc={signatureSrc ?? undefined}
        onCapture={
          mayDeliver
            ? () => navigate(`/workshop-signature?id=${encodeURIComponent(stage.job?.id ?? '')}`)
            : undefined
        }
        compact={compact}
      />
    ),
    odometer: (
      <OdometerSection
        value={odometerOut}
        onChange={setOdometerOut}
        overrideReason={overrideReason}
        onOverrideReason={setOverrideReason}
        compact={compact}
      />
    ),
    gatePass: (
      <GatePassSection
        loading={gatePasses.isLoading}
        error={gatePasses.isError ? gatePasses.error : null}
        onRetry={() => void gatePasses.refetch()}
        gatePass={gatePass}
        expired={passExpired}
        issuing={issuingPass}
        onIssue={mayDeliver ? () => void issuePass() : undefined}
        compact={compact}
      />
    ),
  })

  /* The boards' primary is "Take payment & close". Payment is recorded in the
   * invoice card, through the finance dialog, and closing follows from it
   * (D-218); what this button does is the hand-off itself — save the
   * checklist and the reading onto the signed sign-off and move the card on.
   * So it keeps the name of what it does. Hidden, not disabled, from a role
   * that may not deliver. */
  const completeButton = mayDeliver ? (
    <Button
      size="lg"
      className="w-full"
      onClick={() => void completeDelivery()}
      disabled={stageBusy(stage) || completing}
    >
      <Icon name="Check" size={18} />
      {completing || stage.status === 'saving' ? t('Saving...') : t('Complete Delivery')}
    </Button>
  ) : null

  if (isMobile) {
    return (
      <MobileLayout
        stage={stage}
        invoiceCode={invoice?.id}
        customer={job?.cust}
        panels={panels(true)}
        completeButton={completeButton}
      />
    )
  }
  return (
    <DesktopLayout
      stage={stage}
      plate={vehicle?.plate}
      panels={panels(false)}
      completeButton={completeButton}
    />
  )
}

type Panels = Record<'invoice' | 'checklist' | 'nextService' | 'signature' | 'odometer' | 'gatePass', ReactNode>

/* ----------------------------------------------------------------- desktop */

/** `Delivery.dc.html`: the breadcrumb strip with the vehicle and plate, the
 *  title and the customer, the rail, then the invoice and the checklist on the
 *  left and next service, signature and the primary on the right. The
 *  odometer and the gate pass are not on the board and stay in the aside, under
 *  the signature they belong with. */
function DesktopLayout({
  stage,
  plate,
  panels,
  completeButton,
}: {
  stage: ReturnType<typeof useJobStage>
  plate?: string
  panels: Panels
  completeButton: ReactNode
}) {
  const { t } = usePreferences()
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
            {t('Delivery')}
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
        <h1 className="m-0 font-display text-title-xl text-heading">{t('Vehicle Delivery')}</h1>
        {job?.cust ? <span className="text-copy text-muted">{job.cust}</span> : null}
      </div>

      <WorkflowStepper current={stage.stageLabel} />

      <StageNotice stage={stage} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {panels.invoice}
          {panels.checklist}
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-6">
          {panels.nextService}
          {panels.signature}
          {panels.odometer}
          {panels.gatePass}
          {completeButton}
          <Button variant="outline" size="lg" className="w-full" onClick={() => window.print()}>
            <Icon name="Printer" size={16} />
            {t('Print Delivery Note')}
          </Button>
        </aside>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ mobile */

/** `Delivery.Mobile.dc.html`: navy sub-header with the stage position and the
 *  customer, the stage bar in a strip of its own, one scrolling column, the
 *  primary pinned under it.
 *
 *  `/workshop-delivery` is in `OWNS_MOBILE_CHROME`, so `AppShell` renders no
 *  `MobileHeader` and stops scrolling `main`. The board's back chevron goes to
 *  the QC stage, the one before this. */
function MobileLayout({
  stage,
  invoiceCode,
  customer,
  panels,
  completeButton,
}: {
  stage: ReturnType<typeof useJobStage>
  invoiceCode?: string
  customer?: string
  panels: Panels
  completeButton: ReactNode
}) {
  const { t } = usePreferences()
  const openNav = useMobileNav()
  const index = railIndexFor(stage.job?.stage)

  return (
    <>
      <MobileSubHeader
        backTo="/workshop-qc"
        title={t('Vehicle Delivery')}
        subtitle={
          <>
            {invoiceCode ? (
              <>
                <span dir="ltr" className="font-mono">
                  {invoiceCode}
                </span>
                {' · '}
              </>
            ) : null}
            {t('Progress')} <span dir="ltr">{index + 1}</span>/<span dir="ltr">{WORKSHOP_STAGES.length}</span>
            {customer ? ` · ${customer}` : ''}
          </>
        }
        action={
          openNav ? (
            <button
              type="button"
              onClick={openNav}
              /* The phone board draws no overflow control and no other way to
                 reach navigation, while the tablet gate requires a visible menu
                 button on every app-shell route at a mobile width. So the
                 control is added rather than the gate changed — the same call
                 every earlier stage board needed. */
              aria-label={t('Open menu')}
              className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
            >
              <Icon name="MoreHorizontal" size={20} />
            </button>
          ) : null
        }
      />

      <div className="flex-shrink-0 border-b border-border bg-card px-4 py-2.5 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageSegments index={index} />
      </div>

      {/* The only scrolling region. `min-h-0` so it shrinks inside the column
          rather than pushing the action bar off the bottom. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
        <StageNotice stage={stage} />
        {panels.invoice}
        {panels.checklist}
        {panels.nextService}
        {panels.signature}
        {panels.odometer}
        {panels.gatePass}
      </div>

      <MobileActionBar
        secondary={
          <button
            type="button"
            onClick={() => window.print()}
            aria-label={t('Print Delivery Note')}
            className="flex h-13 w-13 flex-shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-body"
          >
            <Icon name="Printer" size={18} />
          </button>
        }
        primary={completeButton}
      />
    </>
  )
}
