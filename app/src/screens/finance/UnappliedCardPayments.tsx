import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { MonoId } from '@/components/ui/MonoId'
import { ErrorState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { cardPaymentsApi, type CardRefundAttention, type UnappliedCardPayment } from '@/data/repository'

/** Card money the books could not take, refunds not settled and charges never
 *  answered for — on the
 *  Payments screen, and only when there is something to do. Every figure and
 *  every decision is the server's; this asks and reports. */

type Action = { kind: 'apply' | 'refund'; id: string } | { kind: 'resolve'; id: string }

export function UnappliedCardPayments() {
  const { t } = usePreferences()
  const { can } = useSession()
  const queries = useQueryClient()
  const mayView = cardPaymentsApi !== null && can('payments', 'v')
  const found = useQuery({
    queryKey: ['card-payments', 'attention'],
    queryFn: () => cardPaymentsApi!.attention(),
    enabled: mayView,
  })
  /* Money actions take a second click. */
  const [asked, setAsked] = useState<string | null>(null)
  const act = useMutation({
    mutationFn: async (action: Action) => {
      if (action.kind === 'apply') await cardPaymentsApi!.apply(action.id)
      else if (action.kind === 'refund') await cardPaymentsApi!.refundUnapplied(action.id, `unapplied-${action.id}`)
      else return (await cardPaymentsApi!.resolveRefund(action.id)).outcome
      return null
    },
    /* A refused action can still have changed the list. */
    onSettled: () => {
      setAsked(null)
      void queries.invalidateQueries()
    },
  })

  if (!mayView) return null
  if (found.isError) {
    return (
      <Card className="p-4">
        <ErrorState title={t("Couldn't load the card payments")} description={found.error.message} onRetry={() => void found.refetch()} />
      </Card>
    )
  }
  const data = found.data
  if (!data || (data.payments.length === 0 && data.refunds.length === 0 && data.unconfirmed.length === 0)) return null

  const mayApply = can('payments', 'c')
  const mayRefund = can('payments', 'c') && can('invoices', 'e')
  const ids = new Set(data.payments.map((p) => p._id))
  const otherRefunds = data.refunds.filter((r) => !ids.has(r.gatewayPaymentId))

  const confirmable = (kind: 'apply' | 'refund', payment: UnappliedCardPayment, label: string, confirm: string) => {
    const key = `${kind}:${payment._id}`
    return (
      <Button
        size="md"
        variant={asked === key ? 'primary' : 'outline'}
        disabled={act.isPending}
        onClick={() => (asked === key ? act.mutate({ kind, id: payment._id }) : setAsked(key))}
      >
        {asked === key ? confirm : label}
      </Button>
    )
  }

  const refundLine = (refund: CardRefundAttention) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[13px] text-orange-ink">
        {refund.status === 'processing'
          ? t('Refund sent, not confirmed by the gateway')
          : t('Refunded to the card, not yet in the books')}
        {' · '}
        <Money halalas={refund.amountHalalas} />
      </span>
      {mayRefund ? (
        <Button size="md" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ kind: 'resolve', id: refund._id })}>
          {refund.status === 'processing' ? t('Check with the gateway') : t('Record in the books')}
        </Button>
      ) : null}
    </div>
  )

  return (
    <Card className="border-orange-tint-border">
      <div role="alert" className="flex items-center gap-2 rounded-t-xl bg-orange-tint px-[18px] py-[13px] text-orange-ink">
        <Icon name="AlertTriangle" size={16} />
        <h2 className="m-0 font-display text-sm font-bold">
          {t('Card payments needing attention')}: <span dir="ltr">{data.payments.length + otherRefunds.length + data.unconfirmed.length}</span>
        </h2>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
        {data.payments.map((payment) => (
          <li key={payment._id} className="flex flex-col gap-2 px-[18px] py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 text-[13px] text-body">
                <MonoId id={payment.invoiceCode} /> · {payment.customerName}
              </span>
              <span className="font-semibold text-heading">
                <Money halalas={payment.capturedHalalas ?? payment.amountHalalas} />
              </span>
            </div>
            <p className="m-0 text-xs text-muted">
              {t('Money taken by card and not applied to the invoice.')}
              {payment.mock ? ` ${t('Test payment. No card is charged.')}` : ''}
            </p>
            {payment.failureReason ? (
              <p className="m-0 text-xs text-muted" dir="ltr">
                {payment.failureReason}
              </p>
            ) : null}
            {payment.refund ? (
              refundLine(payment.refund)
            ) : (
              <div className="flex flex-wrap gap-2">
                {mayApply ? confirmable('apply', payment, t('Apply to invoice'), t('Confirm: apply to invoice')) : null}
                {mayRefund && data.available
                  ? confirmable('refund', payment, t('Refund to card'), t('Confirm: refund to card'))
                  : null}
              </div>
            )}
          </li>
        ))}
        {otherRefunds.map((refund) => (
          <li key={refund._id} className="px-[18px] py-3">
            {refundLine(refund)}
          </li>
        ))}
        {data.unconfirmed.map((charge) => (
          <li key={charge._id} className="flex flex-col gap-2 px-[18px] py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 text-[13px] text-body">
                <MonoId id={charge.invoiceCode} /> · {charge.customerName}
              </span>
              <span className="font-semibold text-heading">
                <Money halalas={charge.amountHalalas} />
              </span>
            </div>
            <p className="m-0 text-xs text-muted">
              {t('The gateway never answered. The card may have been charged: check its dashboard.')}
              {charge.mock ? ` ${t('Test payment. No card is charged.')}` : ''}
            </p>
          </li>
        ))}
      </ul>
      {act.isError ? (
        <p role="status" className="m-0 px-[18px] pb-3 text-xs text-orange-ink">
          {(act.error as Error).message}
        </p>
      ) : null}
      {act.data === 'unknown' ? (
        <p role="status" className="m-0 px-[18px] pb-3 text-xs text-orange-ink">
          {t('The gateway has not confirmed this refund. Check its dashboard before doing anything else.')}
        </p>
      ) : null}
    </Card>
  )
}
