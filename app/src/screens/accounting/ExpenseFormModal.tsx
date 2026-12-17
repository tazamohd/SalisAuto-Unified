/** New Expense — records a pending expense through `POST /accounting/expenses`
 *  (FI11).
 *
 *  The form sends what the contract accepts (`expenseCreate`), field for field:
 *  the day the cost was incurred, a category, an optional vendor and the amount
 *  in whole halalas. It sends nothing else. An expense has no description and
 *  no reference — there is no column for either — and the route is strict, so a
 *  body carrying one is refused with the field named rather than saved without
 *  it. (The earlier form went through the generic collection create, which the
 *  `expenses` collection is read-only against: nothing it sent ever reached a
 *  route.)
 *
 *  Recording posts nothing to the ledger. The expense waits as `pending` until
 *  someone else approves it, which is when it is recognised; that, and paying
 *  it, are the named actions on the Expenses Management board.
 *
 *  Money is exact: the amount is read as decimal text and sent as an integer
 *  count of halalas, never through a float. A third decimal is refused rather
 *  than rounded — an expense is entered to the halala.
 *
 *  Every submit carries an `Idempotency-Key`, so a retry after a lost
 *  connection returns the first expense instead of recording a second one. The
 *  key belongs to the submitted values: change them and the next submit gets a
 *  new key, because the server refuses a key replayed with a different body. */
import { useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import {
  Field,
  Form,
  FormErrorSummary,
  ServerValidationError,
  useUnsavedChangesGuard,
  useZodForm,
} from '@/components/ui/Form'
import { useToast } from '@/components/ui/Toast'
import { financeTotalsApi, RepositoryError } from '@/data/repository'
import { queryKeys } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { toHalalas } from '@/screens/finance/money'
import { newIdempotencyKey } from './payables-api'
import { NoWritesNotice, refuseDemoWrite, repositoryMessage } from '@/screens/registry/writes'

/** The categories an expense can be recorded under — the vocabulary the
 *  existing rows already carry, sent as the label the list shows. */
const CATEGORY_OPTIONS = [
  { value: 'Rent', label: 'Rent' },
  { value: 'Utilities', label: 'Utilities' },
  { value: 'Office Supplies', label: 'Office Supplies' },
  { value: 'Equipment', label: 'Equipment' },
  { value: 'Maintenance', label: 'Maintenance' },
  { value: 'Marketing', label: 'Marketing' },
  { value: 'Salaries', label: 'Salaries' },
  { value: 'Other', label: 'Other' },
] as const

/** Riyals as typed — `1500`, `1,500.75`, `0.05` — to whole halalas, or `null`
 *  when it is not an amount with at most two decimals. Read as text and summed
 *  digit by digit (`toHalalas`), never through a float.
 *
 *  The shape is strict because the alternative is a silent error in money: a
 *  comma is accepted only in full thousands groups (`1,500`, `12,345,678`).
 *  `1234,50` and `1,5` — a decimal comma — are refused, not read as 12,345.00
 *  and 15.00 riyals, which is what stripping separators would make of them. No
 *  sign either: an expense is a cost, and a negative one is a refund with a
 *  route of its own. Ten digits of riyals is far past any expense and keeps
 *  the halalas an exact integer. */
export function expenseHalalas(text: string): number | null {
  const typed = text.replace(/SAR/gi, '').trim()
  if (!/^(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2})?$/.test(typed)) return null
  return toHalalas(typed)
}

/** Today on the workshop's calendar (Asia/Riyadh, no daylight saving) — the
 *  day the server works in. A UTC date is yesterday between midnight and
 *  03:00 in Riyadh. */
const today = (now: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** A real calendar day, as the contract's `calendarDay` judges one: `2026-02-30`
 *  has the shape of a date and is not one. */
function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}

const expenseForm = z
  .object({
    expenseDate: z.string(),
    category: z.string().trim(),
    vendor: z.string().trim(),
    amount: z.string(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string[], message: string) => ctx.addIssue({ code: 'custom', path, message })
    if (!isCalendarDay(values.expenseDate)) issue(['expenseDate'], 'Choose the day the expense was incurred.')
    if (values.category === '') issue(['category'], 'Choose a category.')
    if (values.vendor.length > 200) issue(['vendor'], 'Keep the vendor to 200 characters.')
    const halalas = expenseHalalas(values.amount)
    if (halalas === null) issue(['amount'], 'Enter the amount in riyals, with at most two decimals.')
    else if (halalas <= 0) issue(['amount'], 'An expense must be for more than SAR 0.00.')
  })
  .transform((values) => ({
    expenseDate: values.expenseDate,
    category: values.category,
    amountHalalas: expenseHalalas(values.amount) as number,
    ...(values.vendor ? { vendor: values.vendor } : {}),
  }))

type ExpenseFormValues = z.input<typeof expenseForm>
type ExpensePayload = z.output<typeof expenseForm>

/** The summary key the Expenses Management board reads (`ExpensesManagement`). */
const SUMMARY_QUERY_KEY = ['expenses-summary'] as const

export function ExpenseFormModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  /* The form is mounted only while the modal is open, so every opening starts
   * from an empty form rather than the expense recorded before it. */
  return <ExpenseForm onClose={onClose} />
}

function ExpenseForm({ onClose }: { onClose: () => void }) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const key = useRef<{ fingerprint: string; value: string } | null>(null)

  const form = useZodForm({
    schema: expenseForm,
    initial: { expenseDate: today(), category: '', vendor: '', amount: '' } satisfies ExpenseFormValues,
    async onSubmit(values: ExpensePayload) {
      refuseDemoWrite(t)
      /* One key per submitted values: a retry of the same expense reuses it,
       * a changed expense gets its own. */
      const fingerprint = JSON.stringify(values)
      if (key.current?.fingerprint !== fingerprint) {
        key.current = { fingerprint, value: newIdempotencyKey('expense') }
      }
      const idempotencyKey = key.current.value
      try {
        const row = (await financeTotalsApi!.recordExpense(values, idempotencyKey)) as { id?: string }
        /* The new expense is pending: the list and the board's counts read
         * the server again rather than trust a row spliced in here. */
        await Promise.all([
          client.invalidateQueries({ queryKey: queryKeys.all('expenses') }),
          client.invalidateQueries({ queryKey: SUMMARY_QUERY_KEY }),
        ])
        toast.show({ title: t('Expense recorded'), description: [row.id, values.vendor || values.category].filter(Boolean).join(' · ') })
        onClose()
      } catch (cause) {
        throw toFormError(cause, t, rtl)
      }
    },
  })

  const { confirmDiscard } = useUnsavedChangesGuard(form.dirty && !form.pending)

  const close = async () => {
    if (form.pending) return
    if (!(await confirmDiscard())) return
    onClose()
  }

  return (
    <Modal
      open
      onClose={() => void close()}
      variant="crud"
      icon="Receipt"
      title={t('New Expense')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Add Expense')}
          </Button>
        </>
      }
    >
      <NoWritesNotice />
      <Form form={form}>
        <FormErrorSummary />
        <Field
          name="expenseDate"
          label="Date"
          kind="date"
          required
          hint={t('The day the cost was incurred.')}
        />
        <Field name="category" label="Category" kind="select" required options={[...CATEGORY_OPTIONS]} placeholder="Choose a category" />
        <Field name="vendor" label="Vendor" optional placeholder="Al-Faisal Trading" />
        <Field
          name="amount"
          label="Amount (SAR)"
          kind="currency"
          required
          hint={t('Riyals, to the halala. Nothing is posted until the expense is approved.')}
        />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Add Expense')}
        </button>
      </Form>
    </Modal>
  )
}

/** A refusal the server attributed to a field, moved onto the control that
 *  caused it; anything else becomes the form-level message. The server names
 *  the amount `amountHalalas` — on this form it is the `amount` input, typed
 *  in riyals. */
function toFormError(cause: unknown, t: (source: string) => string, rtl: boolean): unknown {
  if (!(cause instanceof RepositoryError)) return cause
  if (cause.field) {
    const field = cause.field.split('.')[0]
    return new ServerValidationError({ [field === 'amountHalalas' ? 'amount' : field]: cause.message })
  }
  return new Error(repositoryMessage(cause, t, rtl) ?? cause.message)
}
