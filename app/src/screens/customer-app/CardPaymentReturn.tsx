import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWorkApi, type CustomerCardPayment } from '@/data/repository'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/cn'
import { failureText } from './bits'
import { CardPayError, rememberedCardPayment, useCardPayments, useStartCardPayment } from './card-payment'

/** Customer app · back from the card gateway.
 *
 *  Whatever the address says about the outcome is ignored: the server is asked,
 *  and it asks the gateway. `?payment=` (ours) or the remembered id only picks
 *  *which* payment — the server answers 404 for anybody else's — and with
 *  neither, the newest of this customer's own. So the gateway's redirect and
 *  the native app's deep link are the same address, with nothing in it to
 *  trust: `/customer-app/orders?card-return=1`. */

type Status = CustomerCardPayment['status']

/** Blue for money received or returned, orange for anything needing attention. */
const STATES: Record<Status, { good: boolean; icon: string; title: string; text: string }> = {
  paid: { good: true, icon: 'CheckCircle2', title: 'Payment received', text: 'Your payment is recorded on the invoice.' },
  initiated: {
    good: false,
    icon: 'Clock',
    title: 'Waiting for confirmation',
    text: 'The payment has not been confirmed yet. If you completed it, check again in a moment.',
  },
  failed: { good: false, icon: 'AlertTriangle', title: 'Payment failed', text: 'The card payment did not go through. No payment was recorded.' },
  cancelled: { good: false, icon: 'AlertTriangle', title: 'Payment cancelled', text: 'This payment was cancelled. No payment was recorded.' },
  expired: { good: false, icon: 'AlertTriangle', title: 'Payment expired', text: 'This payment page is no longer open. No payment was recorded.' },
  unapplied: {
    good: false,
    icon: 'AlertTriangle',
    title: 'Money received, not applied',
    text: 'Your money was received but could not be applied to this invoice. The workshop will refund it or apply it. Please do not pay again before speaking to them.',
  },
  refunded: { good: true, icon: 'CheckCircle2', title: 'Payment refunded', text: 'This amount was refunded to your card.' },
  partially_refunded: { good: true, icon: 'CheckCircle2', title: 'Partly refunded', text: 'Part of this amount was refunded to your card.' },
}

const RETRY: readonly Status[] = ['failed', 'cancelled', 'expired']
/** While undecided the server is asked again this often, this many times. */
const POLL_MS = 4000
const POLLS = 5

export function CardPaymentReturn() {
  const { t, language } = usePreferences()
  const [params] = useSearchParams()
  const queries = useQueryClient()
  const [remembered] = useState(rememberedCardPayment)
  const chosen = params.get('payment') ?? remembered
  const list = useCardPayments()
  const id = chosen ?? list.data?.rows[0]?.id ?? null

  const payment = useQuery({
    queryKey: ['customer-app', 'card-payment', id],
    queryFn: async () => {
      const { payment: next } = await customerWorkApi!.confirmCardPayment(id!)
      /* A settled payment changes invoices and passes elsewhere in the app. */
      if (next.status !== 'initiated') {
        void queries.invalidateQueries({ predicate: (query) => query.queryKey[1] !== 'card-payment' })
      }
      return next
    },
    enabled: customerWorkApi !== null && id !== null,
    retry: false,
    gcTime: 0,
    refetchInterval: (query) =>
      query.state.data?.status === 'initiated' && query.state.dataUpdateCount < POLLS ? POLL_MS : false,
  })
  const cancel = useMutation({
    mutationFn: () => customerWorkApi!.cancelCardPayment(id!),
    onSuccess: ({ payment: next }) => {
      queries.setQueryData(['customer-app', 'card-payment', id], next)
      void queries.invalidateQueries({ queryKey: ['customer-app', 'card-payments'] })
    },
  })
  const again = useStartCardPayment()

  const back = (
    <Link to="/customer-app/orders" className="text-center text-sm text-link underline">
      {t('Back to invoices')}
    </Link>
  )

  if (customerWorkApi === null || (id === null && list.data)) {
    return (
      <div className="flex flex-col gap-3">
        <EmptyState icon="CreditCard" title={t('No card payment to show')} />
        {back}
      </div>
    )
  }
  const error = payment.error ?? (id === null ? list.error : null)
  if (error) {
    return (
      <div className="flex flex-col gap-3">
        <ErrorState
          description={failureText(error, t)}
          onRetry={() => void (id === null ? list.refetch() : payment.refetch())}
        />
        {back}
      </div>
    )
  }
  if (!payment.data) return <Loading label="Checking your payment..." />

  const row = payment.data
  const state = STATES[row.status]
  const online = list.data?.online.invoiceIds.includes(row.invoiceId) === true
  return (
    <div className="flex flex-col gap-3">
      <section
        role="status"
        aria-labelledby="card-payment-state"
        className={cn(
          'flex flex-col items-center gap-2 rounded-xl border p-5 text-center',
          state.good ? 'border-border bg-blue-tint text-blue-ink' : 'border-orange-tint-border bg-orange-tint text-orange-ink'
        )}
      >
        <Icon name={state.icon} size={32} />
        <h1 id="card-payment-state" className="m-0 text-lg font-bold">
          {t(state.title)}
        </h1>
        <p className="m-0 text-sm">{t(state.text)}</p>
      </section>

      <dl className="m-0 flex flex-col gap-2 rounded-xl border border-border bg-card p-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t('Invoice')}</dt>
          <dd className="m-0">
            <MonoId id={row.invoiceCode} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t('Amount')}</dt>
          <dd className="m-0 font-semibold text-heading">
            <Money halalas={row.amountHalalas} />
          </dd>
        </div>
        {row.receiptCode ? (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">{t('Receipt number')}</dt>
            <dd className="m-0">
              <MonoId id={row.receiptCode} />
            </dd>
          </div>
        ) : null}
        {row.capturedAt ? (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">{t('Paid on')}</dt>
            <dd className="m-0 text-heading">{formatDate(row.capturedAt, language)}</dd>
          </div>
        ) : null}
      </dl>
      {row.mock ? <p className="m-0 text-center text-xs text-muted">{t('Test payment. No card is charged.')}</p> : null}

      {row.status === 'initiated' ? (
        <>
          <Button variant="primary" size="lg" onClick={() => void payment.refetch()} loading={payment.isFetching}>
            {t('Check again')}
          </Button>
          {row.redirectUrl?.startsWith('https://') ? (
            <a href={row.redirectUrl} className="text-center text-sm text-link underline">
              {t('Return to the payment page')}
            </a>
          ) : null}
          <Button variant="secondary" size="lg" onClick={() => cancel.mutate()} loading={cancel.isPending}>
            {t('Cancel this payment')}
          </Button>
          {cancel.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {t('The payment could not be cancelled. Please try again.')}
            </p>
          ) : null}
        </>
      ) : null}

      {RETRY.includes(row.status) && online ? (
        <>
          <Button
            variant="primary"
            size="lg"
            onClick={() => again.mutate(row.invoiceId)}
            loading={again.isPending}
            disabled={again.isPending}
          >
            {t('Try again')}
          </Button>
          <CardPayError error={again.error} />
        </>
      ) : null}
      {back}
    </div>
  )
}
