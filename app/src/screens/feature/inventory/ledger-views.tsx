import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Section } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Select } from '@/components/ui/Select'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { formatSar } from '@/components/ui/Money'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part, partRef } from './part-row'
import {
  type MovementType,
  type MovementRow,
  type LedgerTotals,
  ledgerTotals,
  onHandFrom,
  openingFrom,
  runningBalances,
} from './ledger'
import { type MovementApi } from './transport'
import { Qty, Unknown, DateCell } from './bits'

/* ─────────────────────────────────────────────────────── transfers and audit */

/** The ledger endpoint is per part, so both ledger tabs start by choosing one.
 *  There is no all-parts movement feed to show, and inventing one by fanning
 *  out a request per part would be a different screen with different costs. */
export function LedgerTab({
  parts,
  loading,
  api,
  unavailable,
  only,
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
  reconcile,
}: {
  parts: readonly Part[]
  loading: boolean
  api: MovementApi | null
  unavailable: string | null
  only?: readonly MovementType[]
  title: string
  subtitle: string
  emptyTitle: string
  emptyDescription: string
  reconcile?: boolean
}) {
  const { t } = usePreferences()
  const [sku, setSku] = useState<string>('')
  const selected = parts.find((part) => part.sku === sku) ?? parts[0] ?? null

  return (
    <Section title={t(title)} subtitle={t(subtitle)}>
      {loading ? (
        <Loading label={t('Loading parts...')} />
      ) : !selected ? (
        <EmptyState
          icon="Package"
          title={t('No parts tracked yet')}
          description={t('Add parts to start tracking stock.')}
        />
      ) : (
        <>
          <label className="flex flex-col gap-1">
            <span className="font-action text-xs font-medium text-heading">{t('Part')}</span>
            <Select
              value={selected.sku}
              onChange={(event) => setSku(event.target.value)}
              aria-label={t('Part')}
              className="h-12 w-full max-w-[420px] bg-inset font-action text-sm"
            >
              {parts.map((part) => (
                <option key={part.sku} value={part.sku}>
                  {`${part.name} — ${part.sku}`}
                </option>
              ))}
            </Select>
          </label>
          <MovementHistory
            part={selected}
            api={api}
            unavailable={unavailable}
            only={only}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            reconcile={reconcile}
          />
        </>
      )}
    </Section>
  )
}

export const TYPE_LABEL: Record<string, string> = {
  in: 'Received',
  out: 'Consumed',
  transfer: 'Transferred',
  adjust: 'Adjusted Up',
  adjust_down: 'Adjusted Down',
  return: 'Returned',
  damage: 'Damaged',
}

/** `GET /inventory/:id/movements`, with the balance each row left behind and —
 *  when asked — the §A11 reconciliation the whole ledger has to satisfy. */
export function MovementHistory({
  part,
  api,
  unavailable,
  only,
  emptyTitle,
  emptyDescription,
  reconcile,
}: {
  part: Part
  api: MovementApi | null
  unavailable: string | null
  only?: readonly MovementType[]
  emptyTitle: string
  emptyDescription: string
  reconcile?: boolean
}) {
  const { t } = usePreferences()
  const ref = partRef(part)
  const query = useQuery<MovementRow[], Error>({
    queryKey: ['inventory-movements', ref],
    queryFn: () => (api as MovementApi).list(ref),
    enabled: api !== null,
  })

  if (!api) {
    return (
      <EmptyState
        icon="CloudOff"
        title={t('The stock ledger is unavailable')}
        description={t(unavailable ?? 'The stock ledger cannot be reached from this build.')}
      />
    )
  }
  if (query.isLoading) return <Loading label={t('Loading movements...')} />
  if (query.isError) {
    return (
      <ErrorState
        title={t("Couldn't load the movement history")}
        description={query.error.message}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const rows = query.data ?? []
  const balances = runningBalances(part.stock, rows)
  const totals = ledgerTotals(rows)
  const opening = openingFrom(part.stock, rows)
  const shown = only ? rows.filter((row) => only.includes(row.type as MovementType)) : rows
  const shownBalances = new Map(rows.map((row, index) => [row.id, balances[index] ?? 0]))

  const columns: Column<MovementRow>[] = [
    { header: 'When', cell: (row) => <DateCell value={t(row.createdAt)} />, code: true },
    {
      header: 'Movement',
      cell: (row) => (
        <Badge background="var(--tint-blue)" color="var(--salis-blue)">
          {t(TYPE_LABEL[row.type] ?? row.type)}
        </Badge>
      ),
    },
    {
      header: 'Quantity',
      cell: (row) => (
        <span
          className={row.delta < 0 ? 'font-mono text-[13px] text-salis-orange-ink' : 'font-mono text-[13px]'}
          dir="ltr"
        >
          {row.delta > 0 ? `+${row.delta}` : row.delta}
        </span>
      ),
    },
    {
      header: 'On Hand After',
      cell: (row) => <Qty value={shownBalances.get(row.id) ?? null} />,
      code: true,
    },
    { header: 'Reference', cell: (row) => row.ref ?? <Unknown />, code: true },
    { header: 'Reason', cell: (row) => row.reason ?? <Unknown /> },
    {
      header: 'Posted To',
      cell: (row) => <PostedTo row={row} />,
      code: true,
    },
  ]

  return (
    <>
      {reconcile ? (
        <Reconciliation
          opening={opening}
          totals={totals}
          onHand={part.stock}
          movements={rows.length}
        />
      ) : null}
      <ChartOfAccounts rows={rows} />
      <DataTable
        caption="Stock movements"
        className="border-0 shadow-none"
        columns={columns}
        rows={shown}
        rowKey={(row) => row.id}
        mobileCard={(row) => (
          <>
            <MobileCardHeader
              title={t(TYPE_LABEL[row.type] ?? row.type)}
              trailing={
                <span
                  className={row.delta < 0 ? 'font-mono text-salis-orange-ink' : 'font-mono'}
                  dir="ltr"
                >
                  {row.delta > 0 ? `+${row.delta}` : row.delta}
                </span>
              }
            />
            <MobileCardRow label={t('When')}>
              <DateCell value={t(row.createdAt)} />
            </MobileCardRow>
            <MobileCardRow label={t('On Hand After')}>
              <Qty value={shownBalances.get(row.id) ?? null} />
            </MobileCardRow>
            <MobileCardRow label={t('Posted To')}>
              <PostedTo row={row} />
            </MobileCardRow>
            {row.reason ? (
              <MobileCardRow label={t('Reason')}>{row.reason}</MobileCardRow>
            ) : null}
          </>
        )}
        empty={<EmptyState icon="History" title={t(emptyTitle)} description={t(emptyDescription)} />}
      />
    </>
  )
}

/** Where a movement reached the books.
 *
 *  A movement is a quantity until it is valued, and a valued movement is a
 *  double entry in the chart of accounts. The row names the entry it became,
 *  with the accounts it touched — and a movement that reached nothing says
 *  that too, rather than looking the same as one that did. */
function PostedTo({ row }: { row: MovementRow }) {
  const { t } = usePreferences()
  const code = row.journalEntryCode ?? null
  const accounts = row.postedAccounts ?? []
  if (!code) {
    return (
      <span className="text-[13px] text-muted">{t('Not posted')}</span>
    )
  }
  return (
    <span className="flex flex-col">
      <span className="font-mono text-[13px] text-salis-blue" dir="ltr">
        {code}
      </span>
      {accounts.length ? (
        <span className="font-mono text-[11px] text-muted" dir="ltr">
          {accounts.join(' · ')}
        </span>
      ) : null}
    </span>
  )
}

/** What these movements did to the chart of accounts.
 *
 *  The point of a stock ledger is that it and the trial balance describe the
 *  same organization, so the value that reached the books and the accounts it
 *  went to are shown beside the quantities — and a ledger whose movements
 *  reached nothing says so plainly instead of looking complete. */
function ChartOfAccounts({ rows }: { rows: readonly MovementRow[] }) {
  const { t } = usePreferences()
  if (rows.length === 0) return null
  const posted = rows.filter((row) => row.journalEntryCode)
  /* A role that may not see part cost gets the value redacted to null, which
   * is not a zero: say so rather than total it as nothing. */
  const valueHidden = posted.some((row) => row.valuedHalalas === null)
  const value = posted.reduce((sum, row) => sum + (row.valuedHalalas ?? 0), 0)
  const accounts = [...new Set(posted.flatMap((row) => row.postedAccounts ?? []))]

  if (posted.length === 0) {
    return (
      <div role="note" className="flex flex-col gap-1.5 rounded-lg border border-border bg-inset p-4">
        <span className="text-[13px] font-semibold text-heading">{t('Chart of accounts')}</span>
        <p className="text-[13px] text-muted">
          {t(
            'No movement of this part has reached the chart of accounts yet. A transfer moves stock between branches of the same organization, and a part with no recorded cost cannot be valued.',
          )}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-inset p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="flex flex-col">
          <span className="text-[11px] text-muted">{t('Posted Value')}</span>
          {valueHidden ? (
            <span className="text-sm font-semibold text-muted">{t('Hidden for your role')}</span>
          ) : (
            <span className="font-mono text-sm font-semibold text-salis-blue" dir="ltr">
              {formatSar(value / 100)}
            </span>
          )}
        </span>
        <span className="flex flex-col">
          <span className="text-[11px] text-muted">{t('Entries')}</span>
          <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
            {posted.length}
          </span>
        </span>
        <span className="flex flex-col">
          <span className="text-[11px] text-muted">{t('Accounts')}</span>
          <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
            {accounts.length ? accounts.join(' · ') : '—'}
          </span>
        </span>
      </div>
      <p className="flex items-center gap-2 text-[13px] text-muted">
        <Icon name="ShieldCheck" size={15} className="flex-shrink-0 text-salis-blue" />
        {t('These movements reached the chart of accounts.')}
      </p>
    </div>
  )
}

/** The §A11 equation, spelled out against this part's own ledger.
 *
 *  Shown rather than asserted silently: if the two sides ever disagree the
 *  screen says so, because a quantity the UI keeps consistent while the
 *  database drifts is worse than a visible failure. */
function Reconciliation({
  opening,
  totals,
  onHand,
  movements,
}: {
  opening: number
  totals: LedgerTotals
  onHand: number
  movements: number
}) {
  const { t } = usePreferences()
  const derived = onHandFrom(opening, totals)
  const agrees = derived === onHand && totals.inconsistent.length === 0

  const terms: [string, number][] = [
    ['Opening', opening],
    ['Received', totals.received],
    ['Transfer In', totals.transferIn],
    ['Returned', totals.returned],
    ['Consumed', -totals.consumed],
    ['Transfer Out', -totals.transferOut],
    ['Adjustments', totals.adjustments],
    ['Damaged', -totals.damaged],
  ]

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-inset p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {terms.map(([label, value]) => (
          <span key={label} className="flex flex-col">
            <span className="text-[11px] text-muted">{t(label)}</span>
            <span className="font-mono text-sm font-semibold text-heading" dir="ltr">
              {value > 0 && label !== 'Opening' ? `+${value}` : value}
            </span>
          </span>
        ))}
        <span className="flex-1" />
        <span className="flex flex-col items-end">
          <span className="text-[11px] text-muted">{t('On Hand')}</span>
          <span
            className={
              agrees
                ? 'font-mono text-sm font-semibold text-salis-blue'
                : 'font-mono text-sm font-semibold text-salis-orange-ink'
            }
            dir="ltr"
          >
            {onHand}
          </span>
        </span>
      </div>
      {agrees ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <Icon name="ShieldCheck" size={15} className="flex-shrink-0 text-salis-blue" />
          {t('The ledger reconciles with the recorded quantity across')}{' '}
          <span dir="ltr" className="font-mono">
            {movements}
          </span>{' '}
          {t('movements.')}
        </p>
      ) : (
        <p role="alert" className="flex items-start gap-2 text-[13px] text-salis-orange-ink">
          <Icon name="AlertTriangle" size={15} className="mt-0.5 flex-shrink-0" />
          {t('The ledger does not reconcile with the recorded quantity. The movements add up to')}{' '}
          <span dir="ltr" className="font-mono">
            {derived}
          </span>
          {'. '}
          {totals.inconsistent.length
            ? t('Some rows record an effect that disagrees with their own type and quantity.')
            : t('Report this before trusting either number.')}
        </p>
      )}
    </div>
  )
}
