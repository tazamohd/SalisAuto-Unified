import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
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
import { AppNotice, failureText } from './bits'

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

function PickupBlock({ card }: { card: CustomerWorkCard }) {
  const { t } = usePreferences()
  const { pickup } = card
  if (pickup.state === 'not_applicable') return null
  /* Locked until the server issues the code (design: the gate pass sits behind
   * a lock until the invoice is paid) — the lock follows the server's state. */
  const locked = pickup.state === 'not_issued'
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-inset p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-card text-salis-blue" aria-hidden>
          <Icon name={locked ? 'Lock' : 'KeyRound'} size={20} />
        </span>
        <span className="text-sm font-semibold text-heading">{t('Ready for pickup')}</span>
      </div>
      {pickup.state === 'issued' ? (
        <>
          <span className="text-xs text-muted">{t('Show this code to the guard at the gate.')}</span>
          <span dir="ltr" translate="no" className="font-mono text-[28px] font-bold tracking-widest text-heading">
            {pickup.code}
          </span>
        </>
      ) : null}
      {pickup.state === 'not_issued' && pickup.reason === 'awaiting_payment' ? (
        <span className="text-xs text-muted">
          {t('Your pickup code has not been issued yet. It is released once your invoice is paid.')}
        </span>
      ) : null}
      {pickup.state === 'not_issued' && pickup.reason !== 'awaiting_payment' ? (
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

function InvoiceBlock({ invoice }: { invoice: CustomerWorkInvoice }) {
  const { t, language } = usePreferences()
  const pay = useMutation({ mutationFn: () => customerWorkApi!.payOnline(invoice.id) })
  const refusal = pay.error as { messages?: { en: string; ar: string }; message?: string } | null
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted">{t('Invoice')}</span>
          <MonoId id={invoice.code} />
        </div>
        <StatusChip tone={toneOf(invoice.status)}>{t(invoice.status)}</StatusChip>
      </div>
      <dl className="m-0 grid grid-cols-3 gap-2 text-xs">
        <div>
          <dt className="text-muted">{t('Total')}</dt>
          <dd className="m-0 font-semibold text-heading">
            <Money sar={fromHalalas(invoice.totalHalalas)} />
          </dd>
        </div>
        <div>
          <dt className="text-muted">{t('Paid')}</dt>
          <dd className="m-0 font-semibold text-heading">
            <Money sar={fromHalalas(invoice.paidHalalas)} />
          </dd>
        </div>
        <div>
          <dt className="text-muted">{t('Balance')}</dt>
          <dd className="m-0 text-base font-bold text-heading">
            <Money sar={fromHalalas(invoice.balanceHalalas)} />
          </dd>
        </div>
      </dl>
      {invoice.balanceHalalas > 0 ? (
        <>
          <Button variant="secondary" size="md" onClick={() => pay.mutate()} loading={pay.isPending} disabled={pay.isPending}>
            <Icon name="CreditCard" size={14} />
            {t('Pay online')}
          </Button>
          {refusal ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {refusal.messages?.[language === 'ar' ? 'ar' : 'en'] ?? refusal.message}
            </p>
          ) : null}
        </>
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
      </div>
      {/* The current stage, led with: what the customer opens this to see. */}
      <div className="flex flex-col gap-1 rounded-xl bg-salis-blue p-4 text-white">
        <span className="text-xs">{t('Current stage')}</span>
        <span className="font-display text-xl font-bold">{t(card.stage)}</span>
      </div>
      <StageProgressBar current={railIndexFor(card.stage) + 1} className="px-0" />

      {card.approval ? (
        <div className="flex flex-col gap-2 rounded-xl border border-orange-tint-border bg-orange-tint p-3.5">
          <div className="flex items-center gap-2">
            <Icon name="AlertTriangle" size={20} className="text-orange-ink" />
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
        <InvoiceBlock key={invoice.id} invoice={invoice} />
      ))}
    </section>
  )
}

export function CustomerWorkCards() {
  const { t } = usePreferences()
  const work = useQuery({
    queryKey: ['customer-app', 'work'],
    queryFn: () => customerWorkApi!.list(),
    enabled: customerWorkApi !== null,
  })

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
