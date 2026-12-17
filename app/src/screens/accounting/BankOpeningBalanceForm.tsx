/** Set opening balance — records or replaces the opening balance of one bank
 *  account through `PUT /accounting/bank-accounts/opening-balance` (FI6).
 *
 *  The form sends what the contract accepts (`bankAccountOpeningBalance`):
 *  the account label exactly as the statement lines carry it, the balance in
 *  whole signed halalas, and the day it holds at the close of. The balance
 *  the screen shows afterwards is this figure plus the lines dated on or
 *  after that day.
 *
 *  Money is exact: the balance is read as decimal text and sent as an integer
 *  count of halalas, never through a float. A third decimal is refused rather
 *  than rounded. The figure is signed — a leading minus or accounting
 *  brackets read as negative — because an account can be overdrawn on the day
 *  it opens in the books.
 *
 *  It is the bank's own figure, entered from the bank statement, and it posts
 *  nothing to the ledger. Recording it again replaces it; the server keeps
 *  the figure that was replaced in the audit trail. */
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
import { usePreferences } from '@/providers/PreferencesProvider'
import { typedHalalas } from '@/screens/finance/money'
import { refuseDemoWrite, repositoryMessage } from '@/screens/registry/writes'

/** The balance of one bank account as typed — `1,500.75`, `-500`, `(1,200)`
 *  — to whole signed halalas, or `null` when it is not an amount with at most
 *  two decimals. */
export function openingBalanceHalalas(text: string): number | null {
  return typedHalalas(text, { signed: true })
}

/** Today on the workshop's calendar (Asia/Riyadh, no daylight saving). */
const today = (now: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/** The day before `day`, read and written as a calendar day in UTC so no zone
 *  shifts the answer. */
const dayBefore = (day: string): string | null => {
  const parsed = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(parsed)) return null
  return new Date(parsed - 86_400_000).toISOString().slice(0, 10)
}

/** The day an opening balance is most likely meant for: the day before the
 *  account's first statement line, so that the balance is the opening balance
 *  plus everything ever imported for the account; today for an account with
 *  no line yet. Either can be changed on the form. */
export function defaultOpeningAsOf(account: { firstStatementDate: string | null }, now: Date = new Date()): string {
  return (account.firstStatementDate ? dayBefore(account.firstStatementDate) : null) ?? today(now)
}

/** A real calendar day, as the contract's `calendarDay` judges one. */
function isCalendarDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === value
}

const openingBalanceForm = z
  .object({
    openingBalance: z.string(),
    asOf: z.string(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string[], message: string) => ctx.addIssue({ code: 'custom', path, message })
    if (!isCalendarDay(values.asOf)) issue(['asOf'], 'Choose the day the balance holds at the close of.')
    if (openingBalanceHalalas(values.openingBalance) === null) {
      issue(['openingBalance'], 'Enter the balance in riyals, with at most two decimals.')
    }
  })
  .transform((values) => ({
    openingBalanceHalalas: openingBalanceHalalas(values.openingBalance) as number,
    asOf: values.asOf,
  }))

type OpeningBalanceFormValues = z.input<typeof openingBalanceForm>
type OpeningBalancePayload = z.output<typeof openingBalanceForm>

export function OpeningBalanceFormModal({
  open,
  onClose,
  account,
  defaultAsOf,
}: {
  open: boolean
  onClose: () => void
  /** The account label exactly as the statement lines carry it. */
  account: string
  /** The as-of day the form opens on (`defaultOpeningAsOf`). */
  defaultAsOf: string
}) {
  if (!open) return null
  /* The form is mounted only while the modal is open, so every opening starts
   * from the account's own default rather than the balance entered before. */
  return <OpeningBalanceForm onClose={onClose} account={account} defaultAsOf={defaultAsOf} />
}

function OpeningBalanceForm({
  onClose,
  account,
  defaultAsOf,
}: {
  onClose: () => void
  account: string
  defaultAsOf: string
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const form = useZodForm({
    schema: openingBalanceForm,
    initial: { openingBalance: '', asOf: defaultAsOf } satisfies OpeningBalanceFormValues,
    async onSubmit(values: OpeningBalancePayload) {
      refuseDemoWrite(t)
      try {
        await financeTotalsApi!.setOpeningBalance({ account, ...values })
        /* The screen reads the account again rather than trusting a row
         * spliced in here: the balance is the server's sum, not this form's. */
        await client.invalidateQueries({ queryKey: ['bank-account-summary'] })
        toast.show({ title: t('Opening balance recorded'), description: account })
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
      icon="Landmark"
      title={t('Set opening balance')}
      dismissible={!form.pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={() => void close()} disabled={form.pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => form.submit()} disabled={form.pending}>
            {form.pending ? t('Saving...') : t('Save')}
          </Button>
        </>
      }
    >
      <Form form={form}>
        <FormErrorSummary />
        <p className="m-0 text-copy text-muted">
          {t('Account')}: <span className="font-medium text-body">{account}</span>
        </p>
        <Field
          name="openingBalance"
          label="Opening balance (SAR)"
          kind="currency"
          required
          hint={t('Use a minus sign for an overdrawn account.')}
        />
        <Field
          name="asOf"
          label="As of"
          kind="date"
          required
          hint={t('The day the bank statement shows this balance at the close of. Lines before it are not added.')}
        />
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden disabled={form.pending}>
          {t('Save')}
        </button>
      </Form>
    </Modal>
  )
}

/** A refusal the server attributed to a field, moved onto the control that
 *  caused it; anything else becomes the form-level message. The server names
 *  the amount `openingBalanceHalalas` — on this form it is the
 *  `openingBalance` input, typed in riyals. */
function toFormError(cause: unknown, t: (source: string) => string, rtl: boolean): unknown {
  if (!(cause instanceof RepositoryError)) return cause
  if (cause.field) {
    const field = cause.field.split('.')[0]
    return new ServerValidationError({ [field === 'openingBalanceHalalas' ? 'openingBalance' : field]: cause.message })
  }
  return new Error(repositoryMessage(cause, t, rtl) ?? cause.message)
}
