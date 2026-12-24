import { useCallback, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { formatSar, Money } from '@/components/ui/Money'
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
import { NotAvailable } from '@/components/shell/NotAvailable'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { queryKeys } from '@/data/useCollection'
import { PAYMENT_METHOD_LABELS, STORE_CREDIT_LABEL, STORE_CREDIT_METHOD } from '@contract'
import { creditUnavailableReason, refreshCredit, spendableCredit, useCustomerCredit } from '@/data/useCustomerCredit'
import { useSession } from '@/providers/SessionProvider'
import { isLive, RepositoryError } from '@/data/repository'
import { PAYMENT_METHODS, newIdempotencyKey, recordPayment, type SettlementMethod } from './api'
import { fromHalalas, invoiceMoney, toHalalas } from './money'
import { invoiceEligibility, type PayableInvoice } from './eligibility'

export type { PayableInvoice } from './eligibility'

/** One user's attempt at one payment, and the key that makes it safe to retry.
 *
 *  The key is minted per *attempt*, not per request: every retry of the same
 *  amount — a double-click, a reload, a resend after a timeout — carries the
 *  key the first attempt used, and the server returns the payment it already
 *  took instead of taking a second one. Change the amount and it is a different
 *  payment, so it gets a different key; reusing the old one there is the case
 *  the API answers with a 409, and rightly.
 *
 *  Exported for `app/tests/finance-payment.test.tsx`, which is where "the
 *  client actually uses idempotency" stops being a claim. */
export function useIdempotentAttempt(): (signature: string) => string {
  const attempt = useRef<{ signature: string; key: string } | null>(null)
  return useCallback((signature: string) => {
    if (attempt.current?.signature === signature) return attempt.current.key
    const key = newIdempotencyKey('pay')
    attempt.current = { signature, key }
    return key
  }, [])
}

/** Why this invoice cannot take a payment, or null when it can.
 *
 *  The server decides — these are the same rules from
 *  `packages/contract/src/rules/money.ts`, restated in front of the user so a
 *  refusal arrives before they type an amount rather than after they submit
 *  one. Enforcement is still the API's; this is the courtesy.
 *
 *  One rule for the whole finance area (`eligibility.ts`), so this dialog and
 *  the row buttons beside it can never offer a payment on one screen and
 *  refuse it on the other. */
export function paymentBlockedReason(invoice: PayableInvoice): string | null {
  return invoiceEligibility(invoice).paymentBlock
}

/** The payment form for one invoice: its schema, the idempotent submit and the
 *  server's settled balance. Shared by the dialog and by the routed
 *  `RecordPayment` page, so the two can never take a payment differently. */
export function useRecordPayment(invoice: PayableInvoice, initialMethod: SettlementMethod = 'Mada') {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const keyFor = useIdempotentAttempt()
  const [settled, setSettled] = useState<{ amountHalalas: number; balanceHalalas: number } | null>(
    null
  )

  const money = invoiceMoney(invoice)
  const blocked = paymentBlockedReason(invoice)
  const reference = invoice._id ?? invoice.id
  const { can } = useSession()
  const maySeeCredit = can('payments', 'v')
  const creditRead = useCustomerCredit(invoice.customerId, maySeeCredit && !blocked)
  const credit = spendableCredit(creditRead.data)
  const creditReason = creditUnavailableReason(creditRead, invoice.customerId, maySeeCredit)
  const opening = initialMethod === STORE_CREDIT_METHOD ? Math.min(money.balanceHalalas, credit) : money.balanceHalalas

  /** The balance is the server's figure. A fixture build has no balance column
   *  at all, so the ceiling check is skipped rather than guessed — the API
   *  applies it regardless, and inventing one here would refuse payments the
   *  server would have accepted. */
  const schema = useMemo(
    () =>
      z
        .object({
          amount: z.string(),
          method: z.string(),
          reference: z.string(),
          paidOn: z.string(),
          note: z.string(),
        })
        .superRefine((values, ctx) => {
          const halalas = toHalalas(values.amount)
          if (halalas === null) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['amount'],
              message: 'Enter the amount received.',
            })
            return
          }
          if (halalas <= 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['amount'],
              message: 'A payment must be greater than zero.',
            })
          }
          if (money.fromServer && halalas > money.balanceHalalas) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['amount'],
              message: 'A payment cannot exceed the outstanding balance.',
            })
          }
          if (values.method === STORE_CREDIT_METHOD && halalas > credit) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['amount'],
              message: "This is more than the customer's store credit.",
            })
          }
          if (!values.method) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['method'],
              message: 'Choose how the payment was made.',
            })
          }
        })
        .transform((values) => ({
          amountHalalas: toHalalas(values.amount) ?? 0,
          method: values.method as SettlementMethod,
          reference: values.reference.trim(),
          paidOn: values.paidOn,
          note: values.note.trim(),
        })),
    [money.fromServer, money.balanceHalalas, credit]
  )

  const form = useZodForm({
    schema,
    initial: {
      amount:
        money.fromServer && money.balanceHalalas > 0
          ? fromHalalas(opening).toFixed(2)
          : '',
      method: initialMethod,
      reference: '',
      paidOn: new Date().toISOString().slice(0, 10),
      note: '',
    },
    async onSubmit(values) {
      /* The signature is the payment, not the click. Two clicks of the same
       * amount are one attempt and carry one key. */
      const signature = [
        reference,
        values.amountHalalas,
        values.method,
        values.reference,
        values.paidOn,
      ].join('|')

      try {
        const result = await recordPayment(
          reference,
          {
            amountHalalas: values.amountHalalas,
            method: values.method,
            ...(values.reference ? { reference: values.reference } : {}),
            ...(values.paidOn ? { paidOn: values.paidOn } : {}),
            ...(values.note ? { note: values.note } : {}),
          },
          keyFor(signature)
        )

        /* The remaining balance shown next is the server's, taken from the
         * invoice it returned — not this page's arithmetic. */
        const after = result.invoice
        setSettled({
          amountHalalas: values.amountHalalas,
          balanceHalalas:
            typeof after?.balanceHalalas === 'number'
              ? after.balanceHalalas
              : typeof after?.totalHalalas === 'number' && typeof after?.paidHalalas === 'number'
                ? after.totalHalalas - after.paidHalalas
                : money.balanceHalalas - values.amountHalalas,
        })

        for (const key of ['invoices', 'invoicePayments', 'receipts'] as const) {
          void client.invalidateQueries({ queryKey: queryKeys.all(key) })
        }
        if (values.method === STORE_CREDIT_METHOD && invoice.customerId) refreshCredit(client, invoice.customerId)
        toast.show({
          title: t('Payment recorded'),
          description: t('The receipt has been raised against this invoice.'),
        })
      } catch (error) {
        /* The balance shown is what was refused, or the reply was lost. */
        if (values.method === STORE_CREDIT_METHOD && invoice.customerId) refreshCredit(client, invoice.customerId)
        const message = paymentRefusal(error, t, rtl)
        /* A rule the server names a field for belongs on that field. Anything
         * else is a form-level failure — never a success toast. */
        const field = (error as { field?: string } | null)?.field
        throw new ServerValidationError(
          field === 'amountHalalas' ? { amount: message } : {},
          message
        )
      }
    },
  })

  return { form, settled, setSettled, blocked, money, credit, creditReason }
}

/** A refused payment in the reader's language. The server's reason is used
 *  when it sent both languages; otherwise the error's code picks a translated
 *  sentence (`refusalText`). The fixture build's refusal names a build
 *  variable, so it is said as the plain fact instead. */
function paymentRefusal(error: unknown, t: (source: string) => string, rtl: boolean): string {
  if (!(error instanceof RepositoryError)) return t('The payment could not be recorded.')
  if (error.code === 'unsupported') return t('Needs the live server')
  return refusalText(error, t, rtl)
}

/** The method choices, named in the reader's language from the contract's
 *  labels (`Credit` is a credit card, not customer credit). Store credit is
 *  offered, with what is left, only to a customer who has some to spend. */
export function paymentMethodOptions(rtl: boolean, creditHalalas = 0) {
  const tenders: { value: string; label: string }[] = PAYMENT_METHODS.map((method) => ({
    value: method,
    label: PAYMENT_METHOD_LABELS[method][rtl ? 'ar' : 'en'],
  }))
  if (creditHalalas <= 0) return tenders
  const name = STORE_CREDIT_LABEL[rtl ? 'ar' : 'en']
  return [...tenders, { value: STORE_CREDIT_METHOD, label: `${name} (${formatSar(fromHalalas(creditHalalas))})` }]
}

/** The balance row when the server is not there to report it: the modal and
 *  the full page both say so in plain words, never with a balance guessed
 *  from the fixture's total. */
export function BalanceNeedsServer() {
  const { t } = usePreferences()
  return (
    <div className="flex flex-col gap-1 rounded border border-border bg-inset px-3 py-2.5 text-[13px]">
      <span className="flex items-center justify-between gap-3">
        <span className="text-body">{t('Balance due')}</span>
        <span className="font-semibold text-muted">{t('Needs the live server')}</span>
      </span>
      <span className="text-xs text-muted">
        {t("The outstanding balance is read from the workshop's server, which this build is not connected to.")}
      </span>
    </div>
  )
}

export function RecordPaymentModal({
  invoice,
  open,
  onClose,
  initialMethod = 'Mada',
}: {
  invoice: PayableInvoice
  open: boolean
  onClose: () => void
  /** The method the form opens on. The delivery desk passes the one the
   *  advisor already picked beside the amount due, so it is not asked twice. */
  initialMethod?: SettlementMethod
}) {
  const { t, rtl } = usePreferences()
  const { form, settled, setSettled, blocked, money, credit } = useRecordPayment(invoice, initialMethod)

  function close() {
    setSettled(null)
    form.reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={settled ? 'Payment recorded' : 'Record payment'}
      variant="capture"
      icon={settled ? 'CircleCheck' : 'CreditCard'}
      description={
        settled ? undefined : `${invoice.id} · ${invoice.cust}`
      }
      footer={
        settled ? (
          <Button size="lg" onClick={close}>
            {t('Done')}
          </Button>
        ) : blocked ? (
          <Button variant="outline" size="lg" onClick={close}>
            {t('Close')}
          </Button>
        ) : undefined
      }
    >
      {settled ? (
        <div className="flex flex-col gap-3">
          <p className="text-[13px] text-body">
            {t('Recorded against')}{' '}
            <span dir="ltr" className="font-mono text-heading">
              {invoice.id}
            </span>
            .
          </p>
          <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
            <span className="text-body">{t('Amount received')}</span>
            <Money sar={fromHalalas(settled.amountHalalas)} className="font-semibold text-heading" />
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-body">{t('Balance due')}</span>
            <Money
              sar={fromHalalas(settled.balanceHalalas)}
              className={
                settled.balanceHalalas > 0
                  ? 'font-bold text-salis-orange-ink'
                  : 'font-bold text-salis-blue'
              }
            />
          </div>
          <p className="text-xs text-muted">
            {t('Balance as the server reports it after this payment.')}
          </p>
        </div>
      ) : blocked ? (
        <p role="alert" className="flex items-start gap-2.5 text-[13px] text-body">
          <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
          {t(blocked)}
        </p>
      ) : (
        <Form form={form}>
          <FormErrorSummary />

          {money.fromServer ? (
            <div className="flex items-center justify-between rounded border border-border bg-inset px-3 py-2.5 text-[13px]">
              <span className="text-body">{t('Balance due')}</span>
              <Money
                sar={fromHalalas(money.balanceHalalas)}
                className="font-semibold text-heading"
              />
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
          <Field name="reference" label="Reference" hint="The transfer or card terminal reference, if there is one." />
          <Field name="paidOn" label="Received on" kind="date" />
          <Field name="note" label="Note" kind="textarea" rows={2} />

          {!isLive ? (
            <NotAvailable
              title="Needs the live server"
              reason="Payments are recorded on the workshop's server, which this build is not connected to."
            />
          ) : null}

          <FormActions>
            <Button type="button" variant="outline" size="lg" onClick={close}>
              {t('Cancel')}
            </Button>
            <SubmitButton label="Record payment" />
          </FormActions>
        </Form>
      )}
    </Modal>
  )
}
