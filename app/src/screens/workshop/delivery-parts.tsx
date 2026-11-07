import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/cn'
import { DATE, DATE_TIME, formatDate } from '@/lib/format'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { StatusBadge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isLive, type RepositoryError } from '@/data/repository'
import type { RowOf } from '@/data/useCollection'
import { fetchServiceReminders, type ServiceReminderRow } from './delivery-api'
import { GatePassQr } from './GatePassQr'

/** The panels of `WorkshopDelivery`, split out so the screen file holds the
 *  state and the two compositions while this one holds what they draw. Both
 *  compositions use every panel here; `compact` is the phone board's tighter
 *  card and smaller headings. */

/* ----------------------------------------------------------------- section */

/** The boards' white card with a display heading. The phone board drops the
 *  heading to 15px and the padding to 16; everything else is shared. */
export function DeliverySection({
  title,
  trailing,
  compact,
  children,
  className,
}: {
  title: ReactNode
  trailing?: ReactNode
  compact?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={cn('flex flex-col', compact ? 'gap-3 p-4' : 'gap-4 p-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2
          className={cn(
            'm-0 text-heading',
            compact ? 'text-copy font-bold' : 'font-display text-title'
          )}
        >
          {title}
        </h2>
        {trailing}
      </div>
      {children}
    </Card>
  )
}

/* ----------------------------------------------------------------- invoice */

type Invoice = RowOf<'invoices'> & {
  _id?: string
  taxHalalas?: number
  totalHalalas?: number
  balanceHalalas?: number
}

/** The board's invoice card: the code and its status in the heading, the
 *  amount due in a tinted well, the parts / labour / VAT split under it, then
 *  the desk's billing controls (`DeliveryBilling`).
 *
 *  The amount shown is the server's balance once the invoice is issued — the
 *  figure the customer actually owes now — and the grand total before then.
 *  Every figure is the server's; nothing here adds one up except the parts and
 *  labour split, which reads the same lines `WorkshopQC` reads.
 *
 *  The board's "E-invoice with QR" line is not drawn. Whether a given invoice
 *  carries a cleared ZATCA QR is the ZATCA module's fact, not one the invoice
 *  row exposes to this desk, and G-06 forbids the desk from adding a field to
 *  learn it. Recorded in WAVE-0. */
export function InvoiceSection({
  invoice,
  partsTotal,
  labourTotal,
  vat,
  grandTotal,
  loading,
  error,
  onRetry,
  billing,
  empty,
  compact,
}: {
  invoice: Invoice | undefined
  partsTotal: number
  labourTotal: number
  vat: number
  grandTotal: number
  loading: boolean
  error: RepositoryError | Error | null | undefined
  onRetry: () => void
  billing: ReactNode
  /** What the card says when no invoice is linked yet — the screen's own
   *  empty state, so the screen that reads the invoice owns its absence. */
  empty: ReactNode
  compact?: boolean
}) {
  const { t } = usePreferences()
  const issued = invoice && invoice.status !== 'draft' && invoice.balanceHalalas != null
  const due = issued ? invoice.balanceHalalas! / 100 : grandTotal

  return (
    <DeliverySection
      compact={compact}
      title={
        <>
          {t('Invoice')}
          {invoice ? (
            <>
              {' '}
              <span dir="ltr" className="font-mono text-label font-semibold text-muted">
                {invoice.id}
              </span>
            </>
          ) : null}
        </>
      }
      trailing={invoice ? <StatusBadge value={invoice.status} label={t(invoice.status.replace(/_/g, ' '))} /> : null}
    >
      {loading ? (
        <Loading label={t('Loading invoice...')} />
      ) : error ? (
        <ErrorState title={t('The invoice could not be loaded')} description={error.message} onRetry={onRetry} />
      ) : !invoice ? (
        empty
      ) : (
        <div
          className={cn(
            'flex flex-wrap items-end justify-between gap-4 rounded-lg bg-inset',
            compact ? 'p-3' : 'p-5'
          )}
        >
          <div className="flex flex-col gap-1">
            <span className="text-label text-muted">
              {issued ? t('Amount due incl. VAT') : t('Grand Total')}
            </span>
            <Money
              sar={due}
              className={cn('font-mono font-semibold text-heading', compact ? 'text-[30px]' : 'text-[34px]')}
            />
          </div>
          <span className="text-[13px] text-muted">
            {t('Parts')} <Money sar={partsTotal} /> · {t('Labor')} <Money sar={labourTotal} /> · {t('VAT')}{' '}
            <Money sar={vat} />
          </span>
        </div>
      )}
      {loading || error ? null : billing}
    </DeliverySection>
  )
}

/* --------------------------------------------------------------- checklist */

export interface HandoverItem {
  key: string
  label: string
}

/** The board's handover checklist: a two-column grid of tall rows on the
 *  desktop, one column of hairline-ruled rows on the phone, the count in the
 *  heading. The rows are native checkboxes, so the label is the accessible
 *  name and the tick is the platform's own. */
export function HandoverChecklist({
  items,
  checked,
  onToggle,
  done,
  compact,
}: {
  items: readonly HandoverItem[]
  checked: Readonly<Record<string, boolean>>
  onToggle: (label: string) => void
  done: number
  compact?: boolean
}) {
  const { t } = usePreferences()
  return (
    <DeliverySection
      compact={compact}
      title={t('Handover checklist')}
      trailing={
        <span dir="ltr" className="font-mono text-label font-semibold text-salis-blue-ink">
          {done} / {items.length}
        </span>
      }
    >
      <div className={cn(compact ? 'flex flex-col' : 'grid grid-cols-1 gap-2 sm:grid-cols-2')}>
        {items.map((item) => {
          const on = Boolean(checked[item.label])
          return (
            <label
              key={item.key}
              className={cn(
                'flex cursor-pointer items-center gap-3',
                compact
                  ? 'min-h-12 border-0 border-t border-solid border-border'
                  : cn('min-h-14 rounded-lg border border-border px-3.5 py-2', on ? 'bg-inset' : 'bg-card')
              )}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onToggle(item.label)}
                className="m-0 h-[22px] w-[22px] flex-shrink-0 accent-salis-blue"
              />
              <span className="text-copy font-semibold text-heading">{t(item.label)}</span>
            </label>
          )
        })}
      </div>
    </DeliverySection>
  )
}

/* ------------------------------------------------------------ next service */

/** The reminder that matters at the desk: the first `due` one, else the first
 *  still `pending`. The route orders `due` first, newest within each. */
function nextReminder(rows: readonly ServiceReminderRow[]): ServiceReminderRow | undefined {
  return rows.find((row) => row.status === 'due') ?? rows.find((row) => row.status === 'pending')
}

/** The board's "Next service" card, read from `GET /service-reminders` for
 *  this vehicle — due at a mileage, on a date, or whichever comes first.
 *
 *  Rendered only against the API, for a role that may view vehicles, once the
 *  vehicle record is known: the fixture build has no reminders route, and a
 *  card that could only ever say "not available" is not worth its space.
 *
 *  The board's "WhatsApp reminder 2 weeks before" toggle is not drawn. No
 *  scheduler exists in this deployment and a reminder is sent only by its
 *  send route when someone acts, so a toggle promising a timed message would
 *  promise something nothing does. Recorded in WAVE-0. */
export function NextServicePanel({
  vehicleId,
  mayView,
  compact,
}: {
  vehicleId: string | undefined
  mayView: boolean
  compact?: boolean
}) {
  const { t, language } = usePreferences()
  const enabled = isLive && mayView && Boolean(vehicleId)
  const reminders = useQuery({
    queryKey: ['service-reminders', 'vehicle', vehicleId ?? ''],
    queryFn: () => fetchServiceReminders(vehicleId!),
    enabled,
  })
  if (!enabled) return null

  const next = reminders.data ? nextReminder(reminders.data) : undefined

  return (
    <DeliverySection compact={compact} title={t('Next service')}>
      {reminders.isLoading ? (
        <Loading label={t('Loading service reminders...')} />
      ) : reminders.isError ? (
        <ErrorState
          title={t('The service reminders could not be loaded')}
          description={reminders.error?.message}
          onRetry={() => void reminders.refetch()}
        />
      ) : !next ? (
        <EmptyState
          icon="CalendarClock"
          title={t('No service reminder for this vehicle')}
          description={t('A reminder is added from the vehicle’s service reminders.')}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <span className="text-copy font-semibold text-heading">{next.serviceType}</span>
          <div className="grid grid-cols-2 gap-3">
            {next.dueKm != null ? (
              <div className="rounded-lg bg-blue-tint p-3 text-salis-blue-ink">
                <span className="block text-xs">{t('Due at')}</span>
                <span dir="ltr" className="block text-end font-mono text-[16px] font-semibold">
                  {next.dueKm.toLocaleString('en-US')} km
                </span>
              </div>
            ) : null}
            {next.dueDate ? (
              <div className="rounded-lg bg-blue-tint p-3 text-salis-blue-ink">
                <span className="block text-xs">{next.dueKm != null ? t('Or by') : t('Due date')}</span>
                <span className="block text-copy font-semibold">{formatDate(next.dueDate, language, DATE)}</span>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </DeliverySection>
  )
}

/* --------------------------------------------------------------- signature */

type Signoff = RowOf<'deliverySignoffs'>

/** The board's signature card. The board draws a pad in place; the pad lives
 *  on `/workshop-signature`, which owns the upload, so this card shows the
 *  captured signature or sends the advisor there to take one. */
export function SignatureSection({
  loading,
  error,
  onRetry,
  signoff,
  signatureSrc,
  onCapture,
  compact,
}: {
  loading: boolean
  error: RepositoryError | Error | null | undefined
  onRetry: () => void
  signoff: Signoff | undefined
  signatureSrc: string | undefined
  /** Absent for a role that may not capture one. */
  onCapture?: () => void
  compact?: boolean
}) {
  const { t, language } = usePreferences()
  return (
    <DeliverySection compact={compact} title={t('Customer Signature')}>
      {loading ? (
        <Loading label={t('Loading signature...')} />
      ) : error ? (
        <ErrorState title={t('The signature could not be loaded')} description={error.message} onRetry={onRetry} />
      ) : !signoff ? (
        <EmptyState
          icon="PenTool"
          title={t('No signature captured yet')}
          description={t('The customer needs to sign before delivery can be completed.')}
          action={
            onCapture ? (
              <Button size="sm" variant="outline" onClick={onCapture}>
                {t('Capture Signature')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-dashed border-border bg-inset p-3">
          {signatureSrc ? (
            <img
              src={signatureSrc}
              alt={t('Customer signature')}
              className="h-[72px] w-[140px] flex-shrink-0 rounded bg-card object-contain"
            />
          ) : null}
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-label font-semibold text-heading">{signoff.signedByName}</span>
            <span className="text-xs text-muted" dir="ltr">
              {formatDate(signoff.agreedAt, language, DATE_TIME)}
            </span>
          </div>
        </div>
      )}
    </DeliverySection>
  )
}

/* ---------------------------------------------------------------- odometer */

/** Not on either board, and kept: the reading out is persisted onto the
 *  sign-off row and checked against the vehicle's highest earlier one
 *  (CC-04), and dropping it to match an artboard would lose a real control. */
export function OdometerSection({
  value,
  onChange,
  overrideReason,
  onOverrideReason,
  compact,
}: {
  value: string
  onChange: (value: string) => void
  overrideReason: string
  onOverrideReason: (value: string) => void
  compact?: boolean
}) {
  const { t } = usePreferences()
  return (
    <DeliverySection compact={compact} title={t('Odometer at Delivery')}>
      <div className="flex flex-col gap-1">
        <label htmlFor="odometer-out" className="font-action text-[11px] font-medium text-heading">
          {t('Reading (km)')}
        </label>
        <Input
          id="odometer-out"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          dir="ltr"
          inputMode="numeric"
          inputSize="sm"
          className="font-mono"
          placeholder="0"
        />
      </div>
      {/* A reading below the vehicle's highest earlier one is a rollback: the
       * server refuses it unless a supervisor gives a reason. The field sits
       * under the reading it explains, so the advisor reads them together. */}
      <div className="flex flex-col gap-1 border-0 border-t border-solid border-border pt-3">
        <label htmlFor="odometer-override" className="font-action text-[11px] font-medium text-heading">
          {t('Supervisor override reason')}
        </label>
        <Input
          id="odometer-override"
          value={overrideReason}
          onChange={(e) => onOverrideReason(e.target.value)}
          maxLength={500}
          placeholder={t('Only if the reading is lower than the vehicle’s last one.')}
          aria-label={t('Supervisor override reason')}
        />
        <p className="m-0 text-[11px] text-muted">
          {t('A reading lower than the vehicle’s highest earlier reading is refused without a supervisor’s reason.')}
        </p>
      </div>
    </DeliverySection>
  )
}

/* --------------------------------------------------------------- gate pass */

type GatePass = RowOf<'gatePasses'>

/** Not on either board, and kept: the QR pass (MM-09) is what lets the car
 *  out of the yard. The code is printed large beside the image because the
 *  text is what the customer reads out if the image cannot be drawn. */
export function GatePassSection({
  loading,
  error,
  onRetry,
  gatePass,
  expired,
  issuing,
  onIssue,
  compact,
}: {
  loading: boolean
  error: RepositoryError | Error | null | undefined
  onRetry: () => void
  gatePass: GatePass | undefined
  expired: boolean
  issuing: boolean
  /** Absent for a role that may not issue one. */
  onIssue?: () => void
  compact?: boolean
}) {
  const { t, language } = usePreferences()
  const issueButton = onIssue ? (
    <Button size="sm" variant="outline" onClick={onIssue} disabled={issuing}>
      <Icon name="QrCode" size={16} />
      {issuing ? t('Issuing...') : t('Issue Gate Pass')}
    </Button>
  ) : null

  return (
    <DeliverySection compact={compact} title={t('Gate Pass')}>
      {loading ? (
        <Loading label={t('Loading gate pass...')} />
      ) : error ? (
        <ErrorState title={t('The gate pass could not be loaded')} description={error.message} onRetry={onRetry} />
      ) : gatePass ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start gap-3">
            <GatePassQr code={gatePass.code} size={96} />
            <div className="min-w-0">
              <p className="m-0 font-mono text-[15px] font-bold text-heading" dir="ltr">
                {gatePass.code}
              </p>
              <p className="m-0 mt-0.5 text-xs text-muted">
                {gatePass.status === 'used'
                  ? t('Released') + ' · ' + formatDate(gatePass.usedAt ?? '', language, DATE_TIME)
                  : t('Expires') + ' ' + formatDate(gatePass.expiresAt, language, DATE_TIME)}
              </p>
              <p className="m-0 mt-0.5 text-xs text-muted">{t('Show this code to the guard at the gate.')}</p>
            </div>
          </div>
          {/* A pass that was spent (or that expired) does not block a new one:
           * the car is at the barrier and needs a live code. */}
          {gatePass.status === 'used' || expired ? issueButton : null}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="m-0 text-label text-muted">
            {t('Issue a pass the customer shows at the gate to collect the vehicle.')}
          </p>
          <p className="m-0 text-xs text-muted">
            {t('The pass is issued once the invoice is paid in full, unless this garage releases vehicles on account.')}
          </p>
          {issueButton}
        </div>
      )}
    </DeliverySection>
  )
}
