import { Money } from '@/components/ui/Money'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { LedgerAccount } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { NotTrackedNote } from './PeriodControls'

/** Presentation shared by the pack-AA statement screens. Every figure passed in
 *  is the server's (`GET /accounting/reports/statements` and siblings); these
 *  components format it and never add it up. */

/** A money cell: halalas in, one division at the boundary. Orange for a
 *  negative figure — the palette has no red. */
export function HalalasCell({ value, strong }: { value: number; strong?: boolean }) {
  const tone = value < 0 ? 'text-salis-orange' : strong ? 'text-heading' : 'text-body'
  return <Money sar={fromHalalas(value)} className={`${tone} ${strong ? 'font-semibold' : ''}`} />
}

/** The accounts of one class with their opening, period debits and credits,
 *  and closing balance, as the server computed them. */
export function LedgerAccountsTable({ accounts, caption }: { accounts: readonly LedgerAccount[]; caption: string }) {
  const { t } = usePreferences()
  const columns: Column<LedgerAccount>[] = [
    { header: 'Code', cell: (a) => a.code, code: true },
    { header: 'Account', cell: (a) => <span className="font-medium text-heading">{a.name}</span> },
    { header: 'Opening', cell: (a) => <HalalasCell value={a.openingHalalas} />, className: 'text-end' },
    { header: 'Debits', cell: (a) => <HalalasCell value={a.debitHalalas} />, className: 'text-end' },
    { header: 'Credits', cell: (a) => <HalalasCell value={a.creditHalalas} />, className: 'text-end' },
    { header: 'Closing', cell: (a) => <HalalasCell value={a.closingHalalas} strong />, className: 'text-end' },
  ]
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={accounts}
      rowKey={(a) => a.code}
      mobileCard={(a) => (
        <>
          <MobileCardHeader title={`${a.code} · ${a.name}`} trailing={<HalalasCell value={a.closingHalalas} strong />} />
          <MobileCardRow label={t('Opening')}>
            <HalalasCell value={a.openingHalalas} />
          </MobileCardRow>
          <MobileCardRow label={t('Movement')}>
            <HalalasCell value={a.movementHalalas} />
          </MobileCardRow>
        </>
      )}
    />
  )
}

/** Says where the opening balances came from, and — for a branch-scoped
 *  reader — why they are absent. */
export function CarriedBalancesNote({
  included,
  carriedHalalas,
}: {
  included: boolean
  carriedHalalas: number
}) {
  const { t } = usePreferences()
  if (!included) {
    return (
      <NotTrackedNote title="Your branch's postings only">
        {t(
          'Balances carried on the chart of accounts are organization-wide, and your access covers one branch, so they are left out: the figures below are the journal lines posted in your branch.',
        )}
      </NotTrackedNote>
    )
  }
  if (carriedHalalas === 0) return null
  return (
    <NotTrackedNote title="Opening balances not explained by a posting">
      {t(
        'Part of these balances was carried on the chart of accounts before any journal line recorded it (opening or imported balances). It is included so the closing figures equal the trial balance:',
      )}{' '}
      <HalalasCell value={carriedHalalas} />
    </NotTrackedNote>
  )
}
