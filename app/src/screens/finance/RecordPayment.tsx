import type { ReactNode } from 'react'
// Design: project/workshop-flow/RecordPayment.dc.html
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatSar, Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import {
  Field,
  Form,
  FormActions,
  FormErrorSummary,
  SubmitButton,
} from '@/components/ui/Form'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useEntity } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { CloseJobCardButton } from '@/screens/workshop/CloseJobCard'
import type { JobRow } from '@/screens/workshop/stages'
import { fromHalalas } from './money'
import { BalanceNeedsServer, paymentMethodOptions, useRecordPayment, type PayableInvoice } from './RecordPaymentModal'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'

/** Record payment, as the page the `RecordPayment` board draws
 *  (`/invoice-payment?id=`), reached from the invoice's own page.
 *
 *  It is the same desk-side payment record as `RecordPaymentModal` —
 *  `POST /invoices/:id/payments` with an idempotency key — through the same
 *  `useRecordPayment`, so the dialog and the page cannot take a payment two
 *  ways. Every amount is the server's: the balance due is the invoice's
 *  `balanceHalalas`, the amount typed is checked against it by the schema and
 *  again by the API, and the balance shown after a payment is the one the
 *  server returns. Nothing here sums, splits or rounds money.
 *
 *  The settled card's «Print» opens the invoice's print view (`/invoice-print`),
 *  which lists the payments recorded against it, and «Close job card» is the
 *  workshop's own `CloseJobCardButton` for the invoice's job card: the same
 *  `POST /jobs/:id/transition`, the same permission and the same server gate.
 *
 *  Board regions with no capability behind them keep their place as
 *  `NotAvailable`: a split across several methods at once (the API records one
 *  method per payment), customer credit while the customer has none to spend
 *  (when they do, «Store credit» is one of the methods; `Credit` is a credit
 *  card), the cash tendered / change helper (the API
 *  records the amount received, and change would be this page's arithmetic),
 *  and «Send receipt» (no messaging provider is configured). Card methods are
 *  recorded, not charged, so G-16 is not involved. */
export function RecordPayment() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  /* On a phone the shell's navy app bar is the only header, and it names
   * the page as the board's mobile canvas does; without this it fell back
   * to the wordmark or the nav section's label. */
  useMobileAppBar({ title: t('Record payment') })
  const [params] = useSearchParams()
  const id = params.get('id')
  const invoice = useEntity('invoices', id ?? undefined)

  if (!id) {
    return (
      <PaymentFrame isMobile={isMobile}>
        <Card className="p-6">
          <EmptyState
            icon="FileQuestion"
            title={t('Choose an invoice to record a payment against')}
            description={t('Open an invoice and choose Record payment.')}
            action={
              <Link to="/invoices" className="font-action text-[13px] font-medium">
                {t('Invoices')}
              </Link>
            }
          />
        </Card>
      </PaymentFrame>
    )
  }
  if (invoice.isLoading) {
    return (
      <PaymentFrame isMobile={isMobile}>
        <Loading label={t('Loading invoice...')} />
      </PaymentFrame>
    )
  }
  if (invoice.error) {
    return (
      <PaymentFrame isMobile={isMobile}>
        <Card className="p-6">
          <ErrorState
            title={t("Couldn't load this invoice")}
            description={refusalText(invoice.error, t, rtl)}
            onRetry={() => void invoice.refetch()}
          />
        </Card>
      </PaymentFrame>
    )
  }
  if (!invoice.data) {
    return (
      <PaymentFrame isMobile={isMobile}>
        <Card className="p-6">
          <EmptyState
            icon="FileQuestion"
            title={t('Invoice not found')}
            description={t('It may have been deleted, or the link is out of date.')}
            action={
              <Link to="/invoices" className="font-action text-[13px] font-medium">
                {t('Invoices')}
              </Link>
            }
          />
        </Card>
      </PaymentFrame>
    )
  }
  return <PaymentPage invoice={invoice.data as unknown as PayableInvoice} isMobile={isMobile} />
}

/** The page frame for the states before an invoice is open: the same heading
 *  as the payment page, so the route always has its one page heading. */
function PaymentFrame({ children, isMobile }: { children: ReactNode; isMobile: boolean }) {
  const { t } = usePreferences()
  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="Wallet" title="Record payment" />
      ) : (
        <PageHeader
          title="Record payment"
          titleEn="Record payment"
          breadcrumb={[{ label: t("Invoices"), to: "/invoices" }, { label: t("Payment") }]}
        />
      )}
      {children}
    </div>
  )
}

function PaymentPage({ invoice, isMobile }: { invoice: PayableInvoice; isMobile: boolean }) {
  const { t, rtl } = usePreferences()
  const navigate = useNavigate()
  const { form, settled, blocked, money, credit, creditReason } = useRecordPayment(invoice)
  const back = `/invoice-detail?id=${encodeURIComponent(invoice.id)}`

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="Wallet"
            title="Record payment"
            subtitle={`${invoice.id} · ${invoice.cust}`}
          />
          {/* The figure the person at the counter is reading off the screen,
              above the form rather than inside it. The server's own
              balance, formatted by the same money helper as the form. */}
          {money.fromServer ? (
            <MobileTotals
              label="Totals"
              items={[
                {
                  label: 'Balance due',
                  value: formatSar(fromHalalas(settled ? settled.balanceHalalas : money.balanceHalalas)),
                  attention: (settled ? settled.balanceHalalas : money.balanceHalalas) > 0,
                },
              ]}
            />
          ) : null}
        </>
      ) : (
        <PageHeader
          title="Record payment"
          titleEn="Record payment"
          subtitle={`${invoice.id} · ${invoice.cust}`}
          breadcrumb={[
            { label: t('Invoices'), to: '/invoices' },
            { label: invoice.id, to: back },
            { label: t('Payment') },
          ]}
        />
      )}

      <Card className="flex max-w-xl flex-col gap-4 p-5">
        {settled ? (
          <>
            <p role="status" className="flex items-center gap-2 text-sm font-semibold text-heading">
              <Icon name="CircleCheck" size={16} className="text-salis-blue" />
              {t('Payment recorded')}
            </p>
            <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
              <span className="text-body">{t('Amount received')}</span>
              <Money sar={fromHalalas(settled.amountHalalas)} className="font-semibold text-heading" />
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-body">{t('Balance due')}</span>
              <Money
                sar={fromHalalas(settled.balanceHalalas)}
                className={settled.balanceHalalas > 0 ? 'font-bold text-salis-orange-ink' : 'font-bold text-salis-blue'}
              />
            </div>
            <p className="text-xs text-muted">{t('Balance as the server reports it after this payment.')}</p>
            <SettledActions invoice={invoice} />
            <NotAvailable
              title="Send receipt"
              reason="Sending the receipt by WhatsApp needs a messaging provider, and none is configured."
            />
            <Button size="lg" onClick={() => navigate(back)}>
              {t('Back to the invoice')}
            </Button>
          </>
        ) : blocked ? (
          <>
            <p role="alert" className="flex items-start gap-2.5 text-[13px] text-body">
              <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
              {t(blocked)}
            </p>
            <Button variant="outline" size="lg" onClick={() => navigate(back)}>
              {t('Back to the invoice')}
            </Button>
          </>
        ) : (
          <Form form={form}>
            <FormErrorSummary />
            {money.fromServer ? (
              <div className="flex items-center justify-between rounded border border-border bg-inset px-3 py-2.5 text-[13px]">
                <span className="text-body">{t('Balance due')}</span>
                <Money sar={fromHalalas(money.balanceHalalas)} className="font-semibold text-heading" />
              </div>
            ) : (
              <BalanceNeedsServer />
            )}
            <Field
              name="amount"
              label="Amount received"
              kind="currency"
              required
              placeholder="0.00"
              hint="The amount the customer handed over, not the invoice total."
            />
            <Field
              name="method"
              label="Method"
              kind="select"
              required
              placeholder={t('Select a method')}
              options={paymentMethodOptions(rtl, credit)}
            />
            <Field name="reference" label="Reference" />
            <Field name="paidOn" label="Received on" kind="date" />
            <Field name="note" label="Note" kind="textarea" rows={2} />
            {!isLive ? (
              <NotAvailable
                title="Needs the live server"
                reason="Payments are recorded on the workshop's server, which this build is not connected to."
              />
            ) : null}
            <FormActions>
              <Button type="button" variant="outline" size="lg" onClick={() => navigate(back)}>
                {t('Cancel')}
              </Button>
              <SubmitButton label="Record payment" />
            </FormActions>
          </Form>
        )}
      </Card>

      {settled || blocked ? null : (
        <div className="flex max-w-xl flex-col gap-3">
          <NotAvailable
            title="Split payment"
            reason="One payment is recorded per method. Save this one, then record the next method from the invoice."
          />
          {creditReason ? <NotAvailable title="Customer credit" reason={creditReason} /> : null}
          <NotAvailable
            title="Tendered and change"
            reason="The payment records the amount received. Cash tendered and change are not recorded."
          />
        </div>
      )}
    </div>
  )
}

/** «Print» and «Close job card» on the settled card. Print is the invoice's
 *  print view; closing is the job card's own control, which renders nothing
 *  for a role the server would refuse. */
function SettledActions({ invoice }: { invoice: PayableInvoice }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const jobCardId = (invoice as PayableInvoice & { jobCardId?: string | null }).jobCardId ?? undefined
  const job = useEntity('jobs', can('jobcards', 'v') ? jobCardId : undefined)

  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
      <Link
        to={`/invoice-print?id=${encodeURIComponent(invoice.id)}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-4 text-[14px] font-semibold text-salis-blue no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
      >
        <Icon name="Printer" size={16} />
        {t('Print')}
      </Link>
      {!jobCardId ? (
        <span className="text-xs text-muted">{t('This invoice is not linked to a job card.')}</span>
      ) : job.data ? (
        <CloseJobCardButton job={job.data as JobRow} />
      ) : null}
    </div>
  )
}
