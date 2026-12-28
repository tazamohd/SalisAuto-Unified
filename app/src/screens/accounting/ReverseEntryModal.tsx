import { useId, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Money } from '@/components/ui/Money'
import { ErrorState } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import type { RowOf } from '@/data/useCollection'
import { bilingualReason } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { fromHalalas } from '@/screens/finance/money'
import { BelowZeroList } from './BelowZeroList'
import { readCashAccounts, reversalBelowZero, type BelowZero } from './cash-below-zero'
import { asksAboutNegativeBalance, ledger, ledgerFailureMessage } from './ledger-api'

type JournalEntry = RowOf<'journalEntries'>

/** Whether an entry may be corrected by reversing it here (FI6).
 *
 *  Only a posted entry somebody wrote by hand: `source` is null exactly when no
 *  document posted it. An invoice's or a bill's own entry is corrected on that
 *  document, a reversal is never reversed, and `reversed` is the server's word
 *  that this entry already has its mirror. A row that carries neither field (the
 *  fixture build) is not offered. */
function canReverseEntry(entry: JournalEntry): boolean {
  return entry.status === 'posted' && entry.source === null && entry.reversed === false && !entry.reversedEntryId
}

/** What the Journal Entries screen draws for reversing: a badge on an entry
 *  already reversed, the button on one that may be, and the dialog. Reversing is
 *  `accounting:a`, the right the server checks. */
export function useEntryReversal(onReversed: (code: string) => void) {
  const { t } = usePreferences()
  const { can } = useSession()
  const [entry, setEntry] = useState<JournalEntry | null>(null)
  const allowed = can('accounting', 'a')

  const badge = (row: JournalEntry) =>
    row.reversed ? (
      <Badge background="var(--tint-neutral)" color="var(--text-muted)">
        {t('Reversed')}
      </Badge>
    ) : null

  /** An entry's status chip with the badge beside it, for the phone card. */
  const status = (row: JournalEntry, chip: ReactNode) => (
    <span className="inline-flex flex-wrap items-center gap-1">
      {chip}
      {badge(row)}
    </span>
  )

  const button = (row: JournalEntry) =>
    allowed && canReverseEntry(row) ? (
      <Button variant="secondary" size="sm" onClick={() => setEntry(row)} aria-label={`${t('Reverse')} ${row.id}`}>
        {t('Reverse')}
      </Button>
    ) : null

  const dialog = entry ? (
    <ReverseEntryModal
      entry={entry}
      onClose={() => setEntry(null)}
      onReversed={(code) => {
        setEntry(null)
        onReversed(code)
      }}
    />
  ) : null

  return { allowed, badge, status, button, dialog }
}

/** Reverses a manual entry: shows its lines, asks why, and posts the mirror
 *  through `POST /accounting/journal-entries/:id/reverse`. No date is sent, so
 *  the server dates the mirror on the workshop's own day.
 *
 *  A mirror that takes a cash or bank account below zero is refused once
 *  (`acknowledgeNegativeBalance`), as a new entry is: the dialog then shows
 *  each account's balance now and after, and the next submit posts it
 *  knowingly. */
function ReverseEntryModal({
  entry,
  onClose,
  onReversed,
}: {
  entry: JournalEntry
  onClose: () => void
  /** Called with the reversed entry's own code. */
  onReversed: (code: string) => void
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const id = useId()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  /* The server asked about a balance below zero: the next submit confirms it. */
  const [confirmNegative, setConfirmNegative] = useState(false)
  const [belowZero, setBelowZero] = useState<BelowZero[]>([])
  const ref = entry._id ?? entry.id
  const lines = useQuery({ queryKey: ['journal-entry-lines', ref], queryFn: () => ledger.entryLines(ref) })

  const submit = async () => {
    setBusy(true)
    setRefusal(null)
    try {
      const { reversal } = await ledger.reverseEntry(ref, {
        reason: reason.trim(),
        ...(confirmNegative ? { acknowledgeNegativeBalance: true } : {}),
      })
      void client.invalidateQueries({ queryKey: ['journalEntries'] })
      void client.invalidateQueries({ queryKey: ['chartOfAccounts'] })
      toast.show({ title: t('Entry reversed'), description: reversal.code })
      onReversed(entry.id)
    } catch (cause) {
      const asks = asksAboutNegativeBalance(cause)
      setConfirmNegative(asks)
      setBelowZero([])
      setRefusal(bilingualReason(cause, rtl) ?? ledgerFailureMessage(cause, t('The entry could not be reversed.'), t))
      if (asks) {
        /* Unread, the question stands without the balances. */
        const accounts = await readCashAccounts().catch(() => null)
        if (accounts) setBelowZero(reversalBelowZero(accounts, lines.data?.rows ?? []))
        else setRefusal((said) => `${said} ${t('The balance now could not be read.')}`)
      }
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Undo2"
      title="Reverse this entry?"
      subject={entry.id}
      description={t('A new entry is posted with every debit and credit swapped. This one stays in the ledger as it is.')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={busy}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void submit()} disabled={busy || !reason.trim() || !lines.data}>
            {busy ? t('Posting…') : confirmNegative ? t('Post with a negative balance') : t('Reverse')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {lines.isError ? (
          <ErrorState
            description={ledgerFailureMessage(lines.error, t("The entry's lines could not be read."), t)}
            onRetry={() => void lines.refetch()}
          />
        ) : lines.data ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Lines')}>
            {lines.data.rows.map((line) => (
              <li key={line._id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2 text-[13px]">
                <span className="text-heading">
                  <span dir="ltr" className="font-mono">{line.accountCode}</span> {line.accountName ? t(line.accountName) : null}
                </span>
                <span className="text-muted">
                  {t(line.debitHalalas > 0 ? 'Debit' : 'Credit')}{' '}
                  <Money sar={fromHalalas(line.debitHalalas > 0 ? line.debitHalalas : line.creditHalalas)} className="text-heading" />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p role="status" className="m-0 text-[13px] text-muted">{t('Loading…')}</p>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={id} className="text-sm font-semibold text-heading">{t('Reason')}</label>
          <Textarea id={id} rows={2} maxLength={500} value={reason} disabled={busy} onChange={(event) => setReason(event.target.value)} />
        </div>
        {refusal ? (
          <p role="alert" className="m-0 rounded border border-border bg-tint-orange px-3 py-2 text-[12px] text-salis-orange-ink">
            {refusal}
          </p>
        ) : null}
        {confirmNegative && belowZero.length > 0 ? <BelowZeroList accounts={belowZero} /> : null}
      </div>
    </Modal>
  )
}
