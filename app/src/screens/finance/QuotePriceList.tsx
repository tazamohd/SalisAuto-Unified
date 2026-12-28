import { Icon } from '@/components/ui/Icon'
import { MaybeHiddenMoney } from '@/components/ui/Money'
import { Skeleton } from '@/components/ui/States'
import { NotAvailable } from '@/components/shell/NotAvailable'
import type { CannedJobRow } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'

/** "Items · from the price list" (QuoteNew.dc.html).
 *
 *  The workshop's price list is its canned jobs: named, priced bundles of
 *  estimate lines (`packages/contract/src/entities/cannedJob.ts`). Ticking a
 *  package copies its lines onto the quote; unticking removes them. The
 *  price shown is the package's server list price before VAT.
 *
 *  The board's OEM / aftermarket tablist has nothing behind it — no part or
 *  package carries a tier — so that region is shown as not available. */

export function QuotePriceList({
  selected,
  busyId,
  onToggle,
}: {
  selected: ReadonlySet<string>
  busyId: string | null
  onToggle: (pkg: CannedJobRow, on: boolean) => void
}) {
  const { t, language } = usePreferences()
  const packages = useCollection('cannedJobs', { filter: { active: true }, sort: 'name:asc', pageSize: 50 })
  const rows = (packages.data ?? []) as readonly CannedJobRow[]

  return (
    <div className="flex flex-col gap-3">
      <NotAvailable
        title="Parts tier"
        reason="Parts and packages carry no OEM or aftermarket tier, so prices cannot be switched between them."
      />
      {packages.isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : packages.isError ? (
        <p className="m-0 text-sm text-muted" role="alert">{t('The price list could not be loaded. Add lines by hand below.')}</p>
      ) : rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('No price-list packages yet. Add lines by hand below.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label={t('Price list')}>
          {rows.map((pkg) => {
            const id = pkg._id ?? pkg.name
            const on = selected.has(id)
            const busy = busyId === id
            const secondary = language === 'ar' ? pkg.name : pkg.nameAr
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-busy={busy || undefined}
                  disabled={busy}
                  onClick={() => onToggle(pkg, !on)}
                  className={cn(
                    'flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-start',
                    on ? 'border-salis-blue bg-tint-blue text-salis-blue' : 'border-border bg-card text-body',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-6 flex-shrink-0 items-center justify-center rounded-md border-2',
                      on ? 'border-salis-blue bg-salis-blue text-white' : 'border-muted bg-card',
                    )}
                  >
                    {on ? <Icon name="Check" size={14} /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{language === 'ar' && pkg.nameAr ? pkg.nameAr : pkg.name}</span>
                    {secondary ? <span className="text-xs text-muted">{secondary}</span> : null}
                  </span>
                  <MaybeHiddenMoney halalas={pkg.priceHalalas} className="font-semibold" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
