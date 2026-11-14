/** The "Journal Items" tab — the ledger behind a document.
 *
 *  Odoo shows a document's journal items as a flat table of accounts, labels
 *  and debit/credit amounts, one block per posting. This is the same thing:
 *  every entry the document posted, and under each entry the lines that make
 *  it up, with the account's code and name, the line's label, and its two
 *  money columns.
 *
 *  **Nothing here is worked out in the browser.** The debit and credit figures
 *  are the server's, in halalas and as the formatted strings the ledger
 *  prints; the entry's own debit/credit totals come with them. The panel adds
 *  no total of its own, because a trial balance that does not add up to the
 *  ledger is worse than no trial balance.
 *
 *  The panel is shared by the customer invoice's detail screen and the
 *  supplier bill's, because both ask the ledger the same question and both
 *  must answer it the same way. */
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { ErrorState, Loading, ReadOnlyNotice } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import {
  journalItems,
  type JournalDocumentKind,
  type JournalEntry,
  type JournalLine,
} from './ledger-documents-api'

/** One posting's lines, as the ledger read returns them. */
function EntryBlock({ entry }: { entry: JournalEntry }) {
  const { t } = usePreferences()

  const columns: Column<JournalLine>[] = [
    {
      header: 'Account',
      cell: (line) => (
        <span className="flex flex-col">
          <span className="font-mono text-xs text-muted" dir="ltr">
            {line.accountCode}
          </span>
          <span className="text-[13px] text-body">{line.accountName}</span>
        </span>
      ),
    },
    {
      header: 'Label',
      cell: (line) => (
        <span className="text-[13px] text-body">{line.narration || entry.narration || '—'}</span>
      ),
    },
    {
      header: 'Debit',
      cell: (line) => (
        <Money sar={line.debitHalalas / 100} className="text-body" />
      ),
      className: 'text-end',
    },
    {
      header: 'Credit',
      cell: (line) => (
        <Money sar={line.creditHalalas / 100} className="text-body" />
      ),
      className: 'text-end',
    },
  ]

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-[18px] py-[13px]">
        <div className="flex min-w-0 items-center gap-2">
          <Icon name="BookOpen" size={15} className="flex-shrink-0 text-salis-blue" />
          <span className="font-mono text-[13px] font-semibold text-heading" dir="ltr">
            {entry.code}
          </span>
          <span className="text-[11px] text-muted" dir="ltr">
            {entry.date}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px]">
          <span className="flex items-center gap-1 text-muted">
            {t('Debit')}
            <Money sar={entry.debitHalalas / 100} className="font-semibold text-heading" />
          </span>
          <span className="flex items-center gap-1 text-muted">
            {t('Credit')}
            <Money sar={entry.creditHalalas / 100} className="font-semibold text-heading" />
          </span>
        </div>
      </div>
      {entry.narration ? (
        <p className="border-b border-border px-[18px] py-2 text-[12px] text-muted">
          {entry.narration}
        </p>
      ) : null}
      <DataTable
        caption={t('Journal items')}
        columns={columns}
        rows={entry.lines}
        rowKey={(line) => line._id}
        empty={
          <EmptyState
            icon="BookOpen"
            title={t('No lines on this entry')}
            description={t('The entry was posted with no lines to show.')}
          />
        }
        mobileCard={(line) => (
          <>
            <MobileCardHeader
              title={line.accountName}
              trailing={
                <span className="font-mono text-[11px] text-muted" dir="ltr">
                  {line.accountCode}
                </span>
              }
            />
            <MobileCardRow label={t('Label')}>
              {line.narration || entry.narration || '—'}
            </MobileCardRow>
            <MobileCardRow label={t('Debit')}>
              <Money sar={line.debitHalalas / 100} />
            </MobileCardRow>
            <MobileCardRow label={t('Credit')}>
              <Money sar={line.creditHalalas / 100} />
            </MobileCardRow>
          </>
        )}
      />
    </Card>
  )
}

export function JournalItemsPanel({
  kind,
  documentId,
}: {
  kind: JournalDocumentKind
  /** The document's own id. Absent means there is nothing to read yet. */
  documentId?: string | null
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  /* The ledger is the accounting module's business: a role that may read the
   * invoice but not the ledger is refused the server's answer, so the tab
   * says so here rather than showing an error it cannot fix. */
  const mayReadLedger = can('accounting', 'v')

  const query = useQuery({
    queryKey: ['journal-items', kind, documentId ?? null],
    queryFn: () => journalItems(kind, documentId as string),
    enabled: isLive && mayReadLedger && Boolean(documentId),
    retry: false,
  })

  if (!mayReadLedger) {
    return (
      <ReadOnlyNotice message={t('Your role cannot read the ledger, so the journal items are not shown.')} />
    )
  }

  if (!isLive) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="BookOpen"
          title={t('The journal items are on the server')}
          description={t(
            'The ledger is read from the API. Set VITE_API_URL to see what a document posted.',
          )}
        />
      </Card>
    )
  }

  if (!documentId) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="BookOpen"
          title={t('Nothing to show yet')}
          description={t('This document has no id to read the ledger with.')}
        />
      </Card>
    )
  }

  if (query.isLoading) {
    return <Loading label={t('Loading the journal items...')} />
  }

  if (query.isError) {
    return (
      <Card className="p-6">
        <ErrorState
          title={t("Couldn't load the journal items")}
          description={query.error?.message}
          onRetry={() => void query.refetch()}
        />
      </Card>
    )
  }

  const entries = query.data?.entries ?? []
  if (entries.length === 0) {
    return (
      <Card className="p-6">
        <EmptyState
          icon="BookOpen"
          title={t('Nothing has been posted to the ledger for this document')}
          description={t(
            'A draft posts nothing. The ledger hears about a document when it is issued, posted or paid.',
          )}
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {entries.map((entry) => (
        <EntryBlock key={entry._id} entry={entry} />
      ))}
    </div>
  )
}
