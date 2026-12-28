import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'
import { customerWorkApi } from '@/data/repository'

/** Paying one invoice by card, shared by the work cards and the payments list.
 *
 *  The server says which invoices can be paid by card, which depends on
 *  the invoice's branch, and how much is charged; nothing here sends an amount. The methods named are the ones every workshop's
 *  account is asked to have on. Which
 *  payment was started is remembered only so the return page knows what to ask
 *  about — never what happened to it. */

/** The return screen is the Invoices tab with `card-return` set. */
export const RETURN_PATH = '/customer-app/orders?card-return=1'
const REMEMBERED = 'salis.cardPayment'

export function rememberedCardPayment(): string | null {
  try {
    return window.localStorage.getItem(REMEMBERED)
  } catch {
    return null
  }
}

export function useCardPayments() {
  return useQuery({
    queryKey: ['customer-app', 'card-payments'],
    queryFn: () => customerWorkApi!.cardPayments(),
    enabled: customerWorkApi !== null,
  })
}

/** Starts (or resumes) a checkout and leaves for the gateway's page. A test
 *  gateway has no page, and an already settled payment needs none: both go
 *  straight to the return screen, which asks the server. */
export function useStartCardPayment() {
  const navigate = useNavigate()
  return useMutation({
    mutationFn: (invoiceId: string) => customerWorkApi!.startCardPayment(invoiceId),
    onSuccess: ({ payment, redirectUrl }) => {
      try {
        window.localStorage.setItem(REMEMBERED, payment.id)
      } catch {
        /* Private browsing: the return page asks for the latest instead. */
      }
      if (redirectUrl?.startsWith('https://')) window.location.assign(redirectUrl)
      else navigate(`${RETURN_PATH}&payment=${encodeURIComponent(payment.id)}`)
    },
  })
}

export function CardPayError({ error }: { error: unknown }) {
  const { t, language } = usePreferences()
  if (!error) return null
  const failure = error as { messages?: { en: string; ar: string } }
  return (
    <p role="alert" className="m-0 flex items-start gap-2 text-xs text-orange-ink">
      <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
      <span>
        {failure.messages?.[language === 'ar' ? 'ar' : 'en'] ??
          t('The payment could not be started. Nothing was charged here. Please try again.')}
      </span>
    </p>
  )
}

type CardPayments = NonNullable<ReturnType<typeof useCardPayments>['data']>

/** Money already taken for this invoice and waiting on the workshop: paying
 *  again, by card or at the counter, would take it twice. */
const heldPayment = (payments: CardPayments, invoiceId: string) =>
  payments.rows.find((row) => row.invoiceId === invoiceId && row.status === 'unapplied')

/** Whether to send the payer to the counter: only once it is known that the
 *  card is no option and that no money is waiting. */
export function usePayAtCounter(invoiceId: string): boolean {
  const { data, isError } = useCardPayments()
  if (!data) return isError
  return !data.online.invoiceIds.includes(invoiceId) && !heldPayment(data, invoiceId)
}

export function CardPayButton({ invoiceId }: { invoiceId: string }) {
  const { t } = usePreferences()
  const payments = useCardPayments()
  const start = useStartCardPayment()
  if (!payments.data) return null

  const held = heldPayment(payments.data, invoiceId)
  if (held) {
    return (
      <p role="status" className="m-0 flex items-start gap-2 text-xs text-orange-ink">
        <Icon name="AlertTriangle" size={14} className="mt-0.5 flex-shrink-0" />
        <span>
          {t('A card payment for this invoice is waiting for the workshop.')}{' '}
          <Link to={`${RETURN_PATH}&payment=${encodeURIComponent(held.id)}`} className="text-link underline">
            {t('View payment')}
          </Link>
        </span>
      </p>
    )
  }
  if (!payments.data.online.invoiceIds.includes(invoiceId)) {
    return (
      <p className="m-0 text-xs text-muted">{t('This invoice cannot be paid online. Please pay at the workshop.')}</p>
    )
  }
  const open = payments.data.rows.find((row) => row.invoiceId === invoiceId && row.status === 'initiated')
  return (
    <div className="flex flex-col gap-2">
      {payments.data.online.mock ? (
        <p className="m-0 text-xs text-muted">{t('Test payment. No card is charged.')}</p>
      ) : null}
      <p className="m-0 text-center text-xs text-muted">{t('Pay with mada, Visa or Mastercard.')}</p>
      <Button
        variant="primary"
        size="lg"
        onClick={() => start.mutate(invoiceId)}
        loading={start.isPending}
        disabled={start.isPending || start.isSuccess}
      >
        <Icon name="CreditCard" size={16} />
        {t('Pay by card')}
      </Button>
      {open ? (
        <Link to={`${RETURN_PATH}&payment=${encodeURIComponent(open.id)}`} className="text-center text-xs text-link underline">
          {t('Check the payment you started')}
        </Link>
      ) : null}
      <CardPayError error={start.error} />
    </div>
  )
}
