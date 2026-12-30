/** Post a manual journal entry (finance F2-07).
 *
 *  ── What this used to be ────────────────────────────────────────────────
 *
 *  An inline schema with one debit account, one credit account and one amount,
 *  pointed at the generic collection writer with `useCreate('journalEntries')`
 *  — a collection that is not writable and never will be, because a journal
 *  entry is written by `postJournalEntry` and by nothing else. So the modal
 *  rendered `NoWritesNotice`, every submission failed, and it carried Edit and
 *  Delete buttons for an entry that is immutable in the database
 *  (`drizzle/0106`). It described a product that did not exist.
 *
 *  ── What it is ──────────────────────────────────────────────────────────
 *
 *  A line grid, two rows to start, posted through `POST /accounting/journal-entries`.
 *  Three consequences of the server's design show on the surface here:
 *
 *   - **Posted on submit.** There is no Save-as-draft, because there is no
 *     draft journal entry. The button says Post, and after it the entry counts.
 *   - **No edit and no delete.** A posted entry is corrected by reversing it,
 *     which is its own action on the entry itself, not a button on this form.
 *   - **Post is disabled until the entry balances**, and the reason is on
 *     screen while it does not. The check is `checkJournalBalanced` from the
 *     contract — the same function the server's gateway calls — so this form
 *     can never enable a submission the server would refuse for being
 *     unbalanced.
 *
 *  **An entry that takes a cash or bank account below zero is asked about**
 *  (FI6). The server refuses it once (`acknowledgeNegativeBalance`); the form
 *  shows each account with its balance now and after, and the next submit posts
 *  it knowingly. A changed entry is asked about again.
 *
 *  Why a grid rather than Odoo's full line editor: the amount goes on one side
 *  of one line, there is no journal picker (a manual entry is posted in the
 *  seeded `MISC` journal, as the expense and payroll postings already are), no
 *  analytic distribution, no tax column and no currency. Twenty lines is the
 *  contract's ceiling and a phone's.
 */
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { useToast } from '@/components/ui/Toast'
import { bilingualReason } from '@/lib/refusal-text'
import { useOpeningDay } from '@/lib/workshopTimeZone'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas } from '@/screens/finance/money'
import { BelowZeroList } from './BelowZeroList'
import { accountsBelowZero, readCashAccounts, type BelowZero } from './cash-below-zero'
import {
  asksAboutNegativeBalance,
  emptyLine,
  halalasOf,
  ledger,
  ledgerFailureMessage,
  ledgerWritable,
  totalsOf,
  type DraftLine,
} from './ledger-api'

/** The contract's `journalEntryCreate` caps the lines at twenty. Repeated
 *  rather than imported because it governs a button's disabled state here, and
 *  the server refusing a twenty-first line is the check that matters. */
const MAX_LINES = 20

export function JournalEntryFormModal({
  open,
  onClose,
  onPosted,
}: {
  open: boolean
  onClose: () => void
  /** Called with the posted entry's code, so the caller can refetch the
   *  ledger it is showing. */
  onPosted?: (code: string) => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  /* The workshop's own day until the user picks one. */
  const openingDay = useOpeningDay(open)
  const [chosenDate, setEntryDate] = useState<string | null>(null)
  const entryDate = chosenDate ?? openingDay
  const [ref, setRef] = useState('')
  const [narration, setNarration] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([emptyLine(), emptyLine()])
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  /* The entry as typed would leave a bank or cash account below zero, and the
   * server said so: the next submit is the person's answer that it should. */
  const [confirmNegative, setConfirmNegative] = useState(false)
  /** Those accounts with their balance now and after, shown while it asks. */
  const [belowZero, setBelowZero] = useState<BelowZero[]>([])

  const totals = useMemo(() => totalsOf(lines), [lines])
  const ready = ledgerWritable && !totals.failure && narration.trim().length > 0 && !pending

  const setLine = (index: number, patch: Partial<DraftLine>) => {
    /* A changed entry is a new question. */
    setConfirmNegative(false)
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)))
  }

  const reset = () => {
    setEntryDate(null)
    setRef('')
    setNarration('')
    setLines([emptyLine(), emptyLine()])
    setFailure(null)
    setConfirmNegative(false)
  }

  const close = () => {
    if (pending) return
    reset()
    onClose()
  }

  const submit = async () => {
    setFailure(null)
    /* A retry after a refusal posts the date it first sent. */
    setEntryDate(entryDate)
    setPending(true)
    try {
      const posted = await ledger.createEntry({
        entryDate,
        ...(ref.trim() ? { ref: ref.trim() } : {}),
        narration: narration.trim(),
        ...(confirmNegative ? { acknowledgeNegativeBalance: true } : {}),
        /* Only the lines that carry something. A blank row left at the bottom
         * of the grid is not a line, and sending it as a pair of zeros would
         * be refused by the server for carrying an amount on neither side. */
        lines: lines
          .filter((line) => line.accountCode.trim())
          .map((line) => {
            /* `halalasOf`, the same parse the running total uses — two parses
             * of the same typed amount is two chances to disagree, and the one
             * that reaches the server would be the one nobody checked. It
             * cannot fail here: `ready` is false while any amount is
             * malformed, and 0 is the correct reading of an untouched side. */
            const debit = halalasOf(line.debit) ?? 0
            const credit = halalasOf(line.credit) ?? 0
            return {
              accountCode: line.accountCode.trim(),
              ...(debit > 0 ? { debitHalalas: debit } : {}),
              ...(credit > 0 ? { creditHalalas: credit } : {}),
              ...(line.narration.trim() ? { narration: line.narration.trim() } : {}),
            }
          }),
      })
      toast.show({ title: t('Journal entry posted'), description: posted.code })
      onPosted?.(posted.code)
      reset()
      onClose()
    } catch (cause) {
      const asks = asksAboutNegativeBalance(cause)
      setConfirmNegative(asks)
      setFailure(bilingualReason(cause, rtl) ?? ledgerFailureMessage(cause, t('The entry could not be posted.'), t))
      if (asks) {
        setBelowZero([])
        /* The refusal names each account and where it would end; where it
         * stands now is read here. Unread, the question stands without it. */
        const accounts = await readCashAccounts().catch(() => null)
        if (accounts) setBelowZero(accountsBelowZero(accounts, lines))
        else setFailure((said) => `${said} ${t('The balance now could not be read.')}`)
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      variant="crud"
      icon="BookOpen"
      title={t('Post Journal Entry')}
      description={t(
        'A journal entry is posted as it is saved. Correct a posted entry by reversing it, never by editing it.',
      )}
      dismissible={!pending}
      footer={
        <>
          <div className="flex-1" />
          <Button variant="subtle" size="lg" onClick={close} disabled={pending}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={!ready}>
            {pending ? t('Posting…') : confirmNegative ? t('Post with a negative balance') : t('Post Entry')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {!ledgerWritable ? (
          <p
            className="rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink"
            role="status"
          >
            {t('Posting to the ledger needs the live API. Nothing can be posted from this build.')}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <label className="flex min-w-[9rem] flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('Entry date')}</span>
            <Input
              type="date"
              value={entryDate}
              onChange={(event) => setEntryDate(event.target.value)}
              aria-label={t('Entry date')}
              inputSize="sm"
            />
          </label>
          <label className="flex min-w-[9rem] flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('Reference')}</span>
            <Input
              value={ref}
              onChange={(event) => setRef(event.target.value)}
              placeholder={t('Bank advice number')}
              aria-label={t('Reference')}
              inputSize="sm"
            />
          </label>
          <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('What this entry is for')}</span>
            <Input
              value={narration}
              onChange={(event) => setNarration(event.target.value)}
              placeholder={t('Accrued rent for June')}
              aria-label={t('What this entry is for')}
              inputSize="sm"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          {lines.map((line, index) => (
            <div key={index} className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-[7rem] flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">{t('Account code')}</span>
                <Input
                  value={line.accountCode}
                  onChange={(event) => setLine(index, { accountCode: event.target.value })}
                  placeholder="1100"
                  aria-label={t('Account code')}
                  inputSize="sm"
                />
              </label>
              <label className="flex min-w-[7rem] flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">{t('Debit')}</span>
                <Input
                  value={line.debit}
                  onChange={(event) => setLine(index, { debit: event.target.value, credit: '' })}
                  placeholder="0.00"
                  aria-label={t('Debit')}
                  inputSize="sm"
                />
              </label>
              <label className="flex min-w-[7rem] flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">{t('Credit')}</span>
                <Input
                  value={line.credit}
                  onChange={(event) => setLine(index, { credit: event.target.value, debit: '' })}
                  placeholder="0.00"
                  aria-label={t('Credit')}
                  inputSize="sm"
                />
              </label>
              <label className="flex min-w-[10rem] flex-1 flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">{t('Line note')}</span>
                <Input
                  value={line.narration}
                  onChange={(event) => setLine(index, { narration: event.target.value })}
                  aria-label={t('Line note')}
                  inputSize="sm"
                />
              </label>
              <Button
                variant="subtle"
                size="sm"
                /* Two lines is the minimum a balanced entry can have, so the
                 * last two rows cannot be removed. */
                disabled={lines.length <= 2 || pending}
                onClick={() => {
                  setConfirmNegative(false)
                  setLines((current) => current.filter((_, i) => i !== index))
                }}
                aria-label={t('Remove this line')}
              >
                <Icon name="Minus" size={14} />
              </Button>
            </div>
          ))}
          <div>
            <Button
              variant="subtle"
              size="sm"
              disabled={lines.length >= MAX_LINES || pending}
              onClick={() => setLines((current) => [...current, emptyLine()])}
            >
              <Icon name="Plus" size={14} />
              {t('Add line')}
            </Button>
          </div>
        </div>

        {/* The running total. A figure typed into the grid is the user's own,
            not a server aggregate, so summing it here is not the §A10 line —
            and the entry the server stores reports its own totals back. */}
        <div className="flex flex-wrap items-center gap-4 rounded border border-border bg-tint-neutral px-3 py-2">
          <span className="text-[12px] text-muted">
            {t('Debits')} <Money sar={fromHalalas(totals.debitHalalas)} className="font-semibold text-heading" />
          </span>
          <span className="text-[12px] text-muted">
            {t('Credits')} <Money sar={fromHalalas(totals.creditHalalas)} className="font-semibold text-heading" />
          </span>
          {totals.failure ? (
            <span className="text-[12px] font-medium text-salis-orange-ink" role="status">
              {t(totals.failure)}
            </span>
          ) : (
            <span className="text-[12px] font-medium text-salis-blue" role="status">
              {t('Balanced')}
            </span>
          )}
        </div>

        {failure ? (
          <p
            className="rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink"
            role="alert"
          >
            {failure}
          </p>
        ) : null}
        {confirmNegative && belowZero.length > 0 ? (
          <BelowZeroList accounts={belowZero} />
        ) : null}
      </div>
    </Modal>
  )
}
