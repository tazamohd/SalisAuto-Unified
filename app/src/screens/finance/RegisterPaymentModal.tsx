import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { INVOICE_PAYABLE_STATUSES, PAYMENT_METHOD_LABELS } from '@contract'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Money } from '@/components/ui/Money'
import { AccountPaymentStateChip } from '@/components/ui/AccountPaymentStateChip'
import {
  Field,
  Form,
  FormActions,
  FormErrorSummary,
  ServerValidationError,
  SubmitButton,
  useZodForm,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { queryKeys, useCollection } from '@/data/useCollection'
import { isLive } from '@/data/repository'
import { PAYMENT_METHODS, registerPayment, writeFailureMessage, type PaymentMethod } from './api'
import { useWorkshopDayDefault } from '@/screens/accounting/useWorkshopDayDefault'
import { useIdempotentAttempt } from './RecordPaymentModal'
import { fromHalalas, invoiceMoney, typedHalalas } from './money'

/** The payment as the server returned it, for the confirmation. */
interface Registered {
  state?: string
  amountHalalas?: number
  matchedHalalas?: number
  residualHalalas?: number
  journalCode?: string | null
}

const OPEN_STATUSES: ReadonlySet<string> = new Set(INVOICE_PAYABLE_STATUSES)
const ON_ACCOUNT = ''

/** Register Payment (finance F1-07, Odoo's `account.payment.register`).
 *
 *  Choose a customer, then one of its open invoices — or none, and the payment
 *  stays open on the customer's account until it is matched. The amount
 *  defaults to the invoice's balance; less pays part of it, more leaves the
 *  excess on account. The journal follows the method (cash to the branch's
 *  cash journal, cards to Mada and cards, transfers and cheques to the bank),
 *  and the server matches the payment and reports what it matched; nothing
 *  here computes a balance. Retrying the same attempt reuses its key, so a
 *  double submit takes the money once. */
export function RegisterPaymentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const keyFor = useIdempotentAttempt()
  const timeZone = useWorkshopTimeZone()
  const [registered, setRegistered] = useState<Registered | null>(null)
  const { data: partners = [] } = useCollection('partners', undefined, { enabled: open })
  const { data: invoices = [] } = useCollection('invoices', undefined, { enabled: open })

  const customers = useMemo(
    () => partners.filter((p) => p._id && p.active !== false && (p.kind === 'customer' || p.kind === 'both')),
    [partners]
  )

  const schema = useMemo(
    () =>
      z
        .object({
          partnerId: z.string(),
          invoiceId: z.string(),
          amount: z.string(),
          method: z.string(),
          paymentDate: z.string(),
          reference: z.string(),
          memo: z.string(),
        })
        .superRefine((values, ctx) => {
          if (!values.partnerId) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['partnerId'], message: 'Choose the customer who paid.' })
          }
          const halalas = values.amount.trim() ? typedHalalas(values.amount) : null
          if (values.amount.trim() && halalas === null) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'Enter the amount in riyals, with at most two decimals.' })
          }
          if (halalas !== null && halalas <= 0) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'A payment must be greater than zero.' })
          }
          if (!values.invoiceId && !values.amount.trim()) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['amount'], message: 'Enter the amount of an on-account payment.' })
          }
          if (!values.method) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['method'], message: 'Choose how the payment was made.' })
          }
        }),
    []
  )

  const form = useZodForm({
    schema,
    initial: {
      partnerId: '',
      invoiceId: ON_ACCOUNT,
      amount: '',
      method: 'Cash',
      paymentDate: workshopToday(timeZone),
      reference: '',
      memo: '',
    },
    async onSubmit(values) {
      const amountHalalas = values.amount.trim() ? (typedHalalas(values.amount) ?? undefined) : undefined
      const body = {
        paymentType: 'inbound' as const,
        partnerId: values.partnerId,
        ...(values.invoiceId ? { invoiceIds: [values.invoiceId] } : {}),
        method: values.method as PaymentMethod,
        ...(amountHalalas ? { amountHalalas } : {}),
        ...(values.paymentDate ? { paymentDate: values.paymentDate } : {}),
        ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
        ...(values.memo.trim() ? { memo: values.memo.trim() } : {}),
      }
      try {
        const result = (await registerPayment(body, keyFor(JSON.stringify(body)))) as Registered
        setRegistered(result)
        for (const key of ['accountPayments', 'invoices'] as const) {
          void client.invalidateQueries({ queryKey: queryKeys.all(key) })
        }
        toast.show({ title: t('Payment registered'), description: t('The payment is posted and matched in Accounting.') })
      } catch (error) {
        const message = writeFailureMessage(error, t('The payment could not be registered.'))
        const field = (error as { field?: string } | null)?.field
        throw new ServerValidationError(
          field === 'amountHalalas' ? { amount: message } : field === 'partnerId' ? { partnerId: message } : {},
          message
        )
      }
    },
  })

  useWorkshopDayDefault(form, 'paymentDate', timeZone, workshopToday)

  const selectedPartner = customers.find((p) => p._id === form.values.partnerId)
  const openInvoices = invoices.filter(
    (invoice) =>
      selectedPartner?.customerId &&
      invoice.customerId === selectedPartner.customerId &&
      OPEN_STATUSES.has(String(invoice.status)) &&
      invoice.paymentState !== 'paid' &&
      invoice.paymentState !== 'in_payment'
  )
  const chosenInvoice = openInvoices.find((invoice) => invoice._id === form.values.invoiceId)

  function close() {
    setRegistered(null)
    form.reset()
    onClose()
  }

  const partnerName = (p: (typeof customers)[number]) => (rtl && p.nameAr ? p.nameAr : p.name)

  return (
    <Modal
      open={open}
      onClose={close}
      title={t(registered ? 'Payment registered' : 'Register payment')}
      variant="capture"
      icon={registered ? 'CircleCheck' : 'HandCoins'}
      footer={
        registered ? (
          <Button size="lg" onClick={close}>
            {t('Done')}
          </Button>
        ) : undefined
      }
    >
      {registered ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-body">{t('Amount received')}</span>
            <Money sar={fromHalalas(registered.amountHalalas ?? 0)} className="font-semibold text-heading" />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-body">{t('Matched to invoices')}</span>
            <Money sar={fromHalalas(registered.matchedHalalas ?? 0)} className="font-semibold text-salis-blue" />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-body">{t('Left on account')}</span>
            <Money
              sar={fromHalalas(registered.residualHalalas ?? 0)}
              className={(registered.residualHalalas ?? 0) > 0 ? 'font-semibold text-salis-orange-ink' : 'font-semibold text-heading'}
            />
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
            <span className="text-body">{t('State')}</span>
            <AccountPaymentStateChip state={registered.state} />
          </div>
          <p className="text-[11px] text-muted">{t('Figures as the server reports them after this payment.')}</p>
        </div>
      ) : (
        <Form form={form}>
          <FormErrorSummary />
          <Field
            name="partnerId"
            label="Customer"
            kind="select"
            required
            placeholder={t('Select a customer')}
            options={customers.map((p) => ({ value: p._id as string, label: partnerName(p) }))}
          />
          <Field
            name="invoiceId"
            label="Invoice"
            kind="select"
            placeholder="No invoice: keep it on account"
            options={openInvoices.map((invoice) => ({ value: invoice._id as string, label: `${invoice.id} · ${invoice.due}` }))}
            hint="Without an invoice the payment stays open on the customer until it is matched."
          />
          {chosenInvoice && invoiceMoney(chosenInvoice).fromServer ? (
            <div className="flex items-center justify-between rounded border border-border bg-inset px-3 py-2.5 text-[13px]">
              <span className="text-body">{t('Balance due')}</span>
              <Money sar={fromHalalas(invoiceMoney(chosenInvoice).balanceHalalas)} className="font-semibold text-heading" />
            </div>
          ) : null}
          <Field
            name="amount"
            label="Amount received"
            kind="currency"
            placeholder="0.00"
            hint="Leave empty to pay the invoice's balance. More than the balance stays on account."
          />
          <Field
            name="method"
            label="Method"
            kind="select"
            required
            options={PAYMENT_METHODS.map((method) => ({ value: method, label: PAYMENT_METHOD_LABELS[method][rtl ? 'ar' : 'en'] }))}
          />
          <Field name="paymentDate" label="Received on" kind="date" />
          <Field name="reference" label="Reference" />
          <Field name="memo" label="Note" kind="textarea" rows={2} />

          {!isLive ? (
            <p className="text-[11px] text-muted">{t('Writes need the API. Set VITE_API_URL to record a real payment.')}</p>
          ) : null}

          <FormActions>
            <Button type="button" variant="outline" size="lg" onClick={close}>
              {t('Cancel')}
            </Button>
            <SubmitButton label="Register payment" />
          </FormActions>
        </Form>
      )}
    </Modal>
  )
}
