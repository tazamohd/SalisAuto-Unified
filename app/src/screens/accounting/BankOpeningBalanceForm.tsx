/** Set opening balance — records or replaces the opening balance of one bank
 *  account through `PUT /accounting/bank-accounts/opening-balance` (FI6).
 *
 *  The form sends what the contract accepts (`bankAccountOpeningBalance`):
 *  the account label exactly as the statement lines carry it, the balance in
 *  whole signed halalas, and the day it holds at the close of. The balance
 *  the screen shows afterwards is this figure plus the lines dated after that
 *  day.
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
import { financeTotalsApi, RepositoryError, type BankAccountView } from '@/data/repository'
import { workshopToday } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { typedHalalas } from '@/screens/finance/money'
import { refuseDemoWrite, repositoryMessage } from '@/screens/registry/writes'
import { useWorkshopDayDefault } from './useWorkshopDayDefault'

/** The balance of one bank account as typed — `1,500.75`, `-500`, `(1,200)`
 *  — to whole signed halalas, or `null` when it is not an amount with at most
 *  two decimals. */
export function openingBalanceHalalas(text: string): number | null {
  return typedHalalas(text, { signed: true })
}

/** A recorded balance as the form shows it, two decimals and no thousands
 *  separator, so it reads back to the same halalas: `-20050` is `-200.50`.
 *  Whole-number arithmetic only. */
export function openingBalanceInput(halalas: number): string {
  const magnitude = Math.abs(halalas)
  const fraction = magnitude % 100
  return `${halalas < 0 ? '-' : ''}${(magnitude - fraction) / 100}.${String(fraction).padStart(2, '0')}`
}

/** The day before `day`, read and written as a calendar day in UTC so no zone
 *  shifts the answer. */
const dayBefore = (day: string): string | null => {
  const parsed = Date.parse(`${day}T00:00:00Z`)
  if (Number.isNaN(parsed)) return null
  return new Date(parsed - 86_400_000).toISOString().slice(0, 10)
}

/** The day the form opens on. For an account that has an opening balance it is
 *  the day recorded with it: somebody correcting the amount must not move the
 *  day without noticing, because the day decides which lines are added. For
 *  one that has none it is the day the balance is most likely meant for: the
 *  day before the account's first statement line, so that the balance is the
 *  opening balance plus everything ever imported for the account; today, on
 *  the workshop's calendar, for an account with no line yet. Any of them can
 *  be changed on the form. */
export function defaultOpeningAsOf(
  account: { firstStatementDate: string | null; openingAsOf?: string | null },
  now: Date = new Date(),
  timeZone?: string,
): string {
  return (
    account.openingAsOf ??
    (account.firstStatementDate ? dayBefore(account.firstStatementDate) : null) ??
    workshopToday(timeZone, now)
  )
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

/** What the form needs of the account's summary row. `account` is the label
 *  exactly as the statement lines carry it. */
type OpeningBalanceAccount = Pick<BankAccountView, 'firstStatementDate' | 'openingAsOf' | 'openingBalanceHalalas'> & {
  account: string
}

interface OpeningBalanceFormProps {
  onClose: () => void
  account: OpeningBalanceAccount
  /** The workshop's own zone, for the day an account with no line opens on. */
  timeZone: string
}

export function OpeningBalanceFormModal({ open, ...props }: OpeningBalanceFormProps & { open: boolean }) {
  if (!open) return null
  /* The form is mounted only while the modal is open, so every opening starts
   * from what the account holds rather than the balance entered before. */
  return <OpeningBalanceForm {...props} />
}

function OpeningBalanceForm({ onClose, account: row, timeZone }: OpeningBalanceFormProps) {
  const { account } = row
  /* Changing a recorded balance starts from the whole of it, the amount and
   * its day, so that correcting one leaves the other as it was. */
  const recorded = row.openingBalanceHalalas
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()

  const form = useZodForm({
    schema: openingBalanceForm,
    initial: {
      openingBalance: recorded === null ? '' : openingBalanceInput(recorded),
      asOf: defaultOpeningAsOf(row, undefined, timeZone),
    } satisfies OpeningBalanceFormValues,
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

  useWorkshopDayDefault(form, 'asOf', timeZone, (zone) => defaultOpeningAsOf(row, undefined, zone))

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
      title={recorded === null ? t('Set opening balance') : t('Change opening balance')}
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
