// Design: project/workshop-flow/CustomerPay.dc.html (the invoice and its payment)
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { GatePassQr } from '@/screens/workshop/GatePassQr'
import { formatDate, formatTime } from '@/lib/format'
import { AppSection } from '@/components/shell/CustomerAppShell'
import { MonoId } from '@/components/ui/MonoId'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { railIndexFor } from '@/screens/workshop/stages'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWorkApi, type CustomerWorkCard, type CustomerWorkInvoice } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { cn } from '@/lib/cn'
import { AppNotice, failureText } from './bits'
import { useCustomerWork } from './work'

/** The word for each job stage, as the customer reads it on their card. The
 *  chip used to translate the raw stage value (`invoiced`, `repair`), which
 *  has no Arabic entry, so an Arabic session showed the English code. */
const STAGE_WORD: Readonly<Record<string, string>> = {
  checkin: 'Check-In',
  inspection: 'Inspection',
  estimate: 'Estimate',
  repair: 'Repair',
  qc: 'Quality Check',
  delivery: 'Delivery',
  invoiced: 'Invoiced',
  closed: 'Closed',
}

/** Customer app · work on my vehicles (Phase 7, customer side).
 *
 *  One card per open job, read from `GET /customer-app/work` — scoped to the
 *  signed-in customer by the server and by RLS, never by a filter drawn here.
 *  Three things matter to a customer at the workshop, and each is shown only
 *  when the server says it is true:
 *
 *  - **Approval needed**: the job is at the estimate stage and an open
 *    approval link exists. The button asks the server for a fresh link (only
 *    the hash of a link is stored, so a stored link cannot be re-opened) and
 *    navigates to the approval page.
 *  - **Ready for pickup**: the gate-pass code, or a plain statement of why
 *    there is none yet.
 *  - **Invoices**: total, paid and balance as the server computed them. This
 *    file adds and subtracts no money.
 *
 *  **Pay online does not work, and says so.** There is no payment provider, so
 *  the action asks the server and shows the refusal it sends back, in the
 *  customer's language (docs/gov-access/online-payment.md). */

/** The pickup half of a work card, as `C08-Pay` and `C09-GatePass` draw it.
 *
 *  - **Issued**: the gate pass — a navy panel holding a white pass with the
 *    QR, the code under it, the vehicle and the time it stays valid. The QR
 *    encodes the same code the guard types, so the text stays the fallback.
 *  - **Awaiting payment**: the car is ready and only the invoice stands in the
 *    way, so the board's blue "ready for pickup" banner carries that sentence.
 *  - Any other state is a plain statement of why there is no code.
 *
 *  Left out, because the work card carries none of them: the pickup bay, the
 *  warranty line, the "old parts kept for you" note and the "car collected"
 *  button (the gate records the exit, not the customer). */
function PickupBlock({ card }: { card: CustomerWorkCard }) {
  const { t, language } = usePreferences()
  const { pickup } = card
  if (pickup.state === 'not_applicable') return null

  if (pickup.state === 'issued' && pickup.code) {
    const settled = card.invoices.length > 0 && card.invoices.every((invoice) => invoice.balanceHalalas <= 0)
    const paidHalalas = card.invoices.reduce((sum, invoice) => sum + invoice.paidHalalas, 0)
    return (
      <section aria-labelledby={`pickup-${card.jobCardId}`} className="flex flex-col gap-4 rounded-2xl bg-salis-navy p-4 text-on-navy">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-salis-bright text-salis-navy">
            <Icon name="Check" size={16} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <h3 id={`pickup-${card.jobCardId}`} className="m-0 text-[15px] font-bold text-on-navy">
              {t('Ready for pickup')}
            </h3>
            {settled ? (
              <p className="m-0 text-xs text-on-navy-muted">
                {t('Paid')}{' '}
                <span dir="ltr" className="font-mono">
                  <Money sar={fromHalalas(paidHalalas)} />
                </span>
              </p>
            ) : (
              <p className="m-0 text-xs text-on-navy-muted">{t('Gate pass')}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-center gap-3.5 rounded-2xl bg-card p-5 text-center text-heading">
          <GatePassQr code={pickup.code} size={188} />
          <span dir="ltr" translate="no" className="font-mono text-lg font-semibold tracking-widest">
            {pickup.code}
          </span>
          <span className="text-[13px] leading-5 text-muted">{t('Show this code to the guard at the gate.')}</span>
          <dl className="m-0 grid w-full grid-cols-2 gap-3 border-t border-dashed border-border pt-3.5 text-start">
            <div className="min-w-0">
              <dt className="text-xs text-muted">{t('Vehicle')}</dt>
              <dd className="m-0 truncate text-sm font-semibold">{card.vehicleLabel}</dd>
            </div>
            {pickup.expiresAt ? (
              <div className="min-w-0">
                <dt className="text-xs text-muted">{t('Valid until')}</dt>
                <dd className="m-0 text-sm font-semibold">
                  {formatDate(pickup.expiresAt, language)} · <span dir="ltr">{formatTime(pickup.expiresAt, language)}</span>
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>
    )
  }

  if (pickup.state === 'not_issued' && pickup.reason === 'awaiting_payment') {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-salis-blue p-3.5 text-white">
        <Icon name="CheckCircle2" size={22} className="flex-shrink-0" />
        <div className="min-w-0">
          <p className="m-0 text-[15px] font-bold">{t('Ready for pickup')}</p>
          <p className="m-0 text-xs">{t('Your pickup code has not been issued yet. It is released once your invoice is paid.')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-inset p-3">
      <div className="flex items-center gap-2">
        <Icon name="KeyRound" size={14} className="text-salis-blue" />
        <span className="text-[13px] font-semibold text-heading">{t('Ready for pickup')}</span>
      </div>
      {pickup.state === 'not_issued' ? (
        <span className="text-xs text-muted">
          {t('Your pickup code has not been issued yet. The workshop will release it when your vehicle is ready.')}
        </span>
      ) : null}
      {pickup.state === 'expired' ? (
        <span className="text-xs text-muted">{t('This pickup code has expired. Ask the workshop for a new one.')}</span>
      ) : null}
      {pickup.state === 'used' ? (
        <span className="text-xs text-muted">{t('This vehicle has already left the workshop.')}</span>
      ) : null}
    </div>
  )
}

/** How the board offers to pay (`CustomerPay.dc.html`). Only the counter is
 *  real. The three online methods are drawn because the customer will look
 *  for them, and each one answers with the server's own refusal: there is no
 *  payment provider (G-16, docs/gov-access/online-payment.md), so nothing on
 *  this screen can take money. */
const PAY_METHODS = [
  { id: 'mada', label: 'Mada', note: 'Online', online: true },
  { id: 'apple-pay', label: 'Apple Pay', note: 'Online', online: true },
  { id: 'stc-pay', label: 'STC Pay', note: 'Online', online: true },
  { id: 'counter', label: 'Pay at the counter', note: 'At the workshop', online: false },
] as const

type PayMethod = (typeof PAY_METHODS)[number]['id']

/** One invoice as the Pay board draws it: the tax-invoice card with the
 *  server's total, paid and balance, then — while a balance is owed — the
 *  payment-method choice and its one action.
 *
 *  Not drawn, because the customer's work card does not carry them: the
 *  parts / labour / VAT split, the invoice date, the ZATCA QR and its PDF
 *  download, and the paid state's receipt number and visit rating. */
function InvoiceBlock({ invoice, vehicleLabel }: { invoice: CustomerWorkInvoice; vehicleLabel: string }) {
  const { t, language } = usePreferences()
  const [method, setMethod] = useState<PayMethod | null>(null)
  const pay = useMutation({ mutationFn: () => customerWorkApi!.payOnline(invoice.id) })
  const refusal = pay.error as { messages?: { en: string; ar: string }; message?: string } | null
  const chosen = PAY_METHODS.find((m) => m.id === method)
  const owed = invoice.balanceHalalas > 0
  return (
    <div className="flex flex-col gap-3">
      <section aria-label={t('Tax invoice')} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="m-0 text-[15px] font-bold text-heading">{t('Simplified tax invoice')}</p>
            <MonoId id={invoice.code} className="text-[13px] font-semibold text-heading" />
          </div>
          <StatusChip tone={toneOf(invoice.status)}>{t(invoice.status)}</StatusChip>
        </div>
        <p className="m-0 truncate text-xs text-muted">{vehicleLabel}</p>
        <dl className="m-0 flex flex-col gap-1.5 border-t border-border pt-2 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">{t('Total')}</dt>
            <dd className="m-0 text-heading">
              <Money sar={fromHalalas(invoice.totalHalalas)} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">{t('Paid')}</dt>
            <dd className="m-0 text-heading">
              <Money sar={fromHalalas(invoice.paidHalalas)} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
            <dt className="text-[15px] font-bold text-heading">{t('Balance')}</dt>
            <dd className="m-0 font-mono text-base font-bold text-heading" dir="ltr">
              <Money sar={fromHalalas(invoice.balanceHalalas)} />
            </dd>
          </div>
        </dl>
      </section>

      {owed ? (
        <section aria-labelledby={`pay-${invoice.id}`} className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4">
          <h3 id={`pay-${invoice.id}`} className="m-0 text-[15px] font-bold text-heading">
            {t('Payment method')}
          </h3>
          <div role="radiogroup" aria-labelledby={`pay-${invoice.id}`} className="flex flex-col gap-2">
            {PAY_METHODS.map((m) => {
              const on = method === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setMethod(m.id)
                    pay.reset()
                  }}
                  className={cn(
                    'box-border flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-lg bg-card px-3.5 text-start transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright',
                    on ? 'border-2 border-salis-blue text-heading' : 'border border-border text-body hover:bg-row-hover'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2',
                      on ? 'border-salis-blue' : 'border-border'
                    )}
                  >
                    {on ? <span className="h-2.5 w-2.5 rounded-full bg-salis-blue" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{t(m.label)}</span>
                    <span className="block text-xs text-muted">{t(m.note)}</span>
                  </span>
                  <Icon name={m.online ? 'CreditCard' : 'Store'} size={16} className="flex-shrink-0 text-muted" />
                </button>
              )
            })}
          </div>

          {chosen?.online ? (
            <>
              <Button variant="primary" size="lg" onClick={() => pay.mutate()} loading={pay.isPending} disabled={pay.isPending}>
                <Icon name="CreditCard" size={16} />
                {t('Pay online')}
              </Button>
              {refusal ? (
                <p role="alert" className="m-0 flex items-start gap-2 text-xs text-orange-ink">
                  <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
                  <span>{refusal.messages?.[language === 'ar' ? 'ar' : 'en'] ?? refusal.message}</span>
                </p>
              ) : null}
            </>
          ) : null}
          {chosen && !chosen.online ? (
            <p role="status" className="m-0 flex items-start gap-2 rounded-lg bg-blue-tint px-3 py-2.5 text-xs text-blue-ink">
              <Icon name="Store" size={14} className="mt-0.5 flex-shrink-0" />
              <span>{t('Pay the balance at the workshop counter. The workshop records your payment there.')}</span>
            </p>
          ) : null}
          {!chosen ? <p className="m-0 text-xs text-muted">{t('Choose how you will pay.')}</p> : null}
          <p className="m-0 text-center text-xs text-muted">{t('The gate pass is issued once the invoice is paid.')}</p>
        </section>
      ) : null}
    </div>
  )
}

function WorkCard({ card }: { card: CustomerWorkCard }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  const open = useMutation({
    mutationFn: () => customerWorkApi!.openApproval(card.jobCardId),
    onSuccess: (link) => navigate(link.path),
  })
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-heading">{card.vehicleLabel}</div>
          <MonoId id={card.code} />
        </div>
        <StatusChip tone={toneOf(card.stage)}>{t(STAGE_WORD[card.stage] ?? card.stage)}</StatusChip>
      </div>
      <StageProgressBar current={railIndexFor(card.stage) + 1} className="px-0" />

      {card.approval ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-orange-tint-border bg-orange-tint p-3">
          <div className="flex items-center gap-2">
            <Icon name="AlertTriangle" size={14} className="text-orange-ink" />
            <span className="text-[13px] font-semibold text-heading">{t('Approval needed')}</span>
          </div>
          <span className="text-xs text-muted">
            {t('An estimate is waiting for your approval.')}{' '}
            <span dir="ltr" className="font-mono">
              {card.approval.estimateCode}
            </span>
          </span>
          <Button variant="primary" size="md" onClick={() => open.mutate()} loading={open.isPending} disabled={open.isPending}>
            {t('Review and approve')}
          </Button>
          {open.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {failureText(open.error, t) ?? t('The approval page could not be opened.')}
            </p>
          ) : null}
        </div>
      ) : null}

      <PickupBlock card={card} />

      {card.invoices.map((invoice) => (
        <InvoiceBlock key={invoice.id} invoice={invoice} vehicleLabel={card.vehicleLabel} />
      ))}
    </section>
  )
}

export function CustomerWorkCards() {
  const { t } = usePreferences()
  const work = useCustomerWork()

  /* A build with no API has no work to show; the orders lists below still
   * render from their own sources, so say nothing rather than a substitute. */
  if (customerWorkApi === null) return null
  if (work.isLoading) return <Loading label="Loading..." />
  if (work.isError || !work.data) {
    return <ErrorState description={failureText(work.error, t)} onRetry={() => void work.refetch()} />
  }
  if (work.data.cards.length === 0) return null

  return (
    <>
      <AppSection title={t('Work on your vehicles')} />
      {work.data.cards.map((card) => (
        <WorkCard key={card.jobCardId} card={card} />
      ))}
      <AppNotice>{t('Online payment is not available yet. Please pay at the workshop.')}</AppNotice>
    </>
  )
}
