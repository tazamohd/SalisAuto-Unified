import { SearchField, Section } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { MaybeHiddenMoney, Money } from '@/components/ui/Money'
import { EmptyState, PermissionDenied, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { sellsBelowCost } from '@contract/rules/inventory'
import { type Part, VALUE_LABEL, priceHalalasOf, costHalalasOf, stockValueOf, valueBasisOf } from './part-row'
import { BelowCostWarning, Unknown } from './bits'

/* ─────────────────────────────────────────────────────────────────── pricing */

export function PricingTab({
  parts,
  loading,
  hidePrice,
  hideCost,
  query,
  onQuery,
  onSetCost,
}: {
  parts: readonly Part[]
  loading: boolean
  hidePrice: boolean
  hideCost: boolean
  query: string
  onQuery: (next: string) => void
  /** Present when the caller may edit the catalogue and may see cost. */
  onSetCost?: (part: Part) => void
}) {
  const { t } = usePreferences()

  if (hidePrice && hideCost) {
    return (
      <Section title={t('Pricing & Margin')}>
        <PermissionDenied
          description={t('Your role may see stock levels but not part prices, cost or margin.')}
        />
      </Section>
    )
  }

  const knownCost = parts.some((part) => costHalalasOf(part) !== null)
  const unpriced = hideCost ? 0 : parts.filter((part) => costHalalasOf(part) === null).length
  const canSetCost = !hideCost && onSetCost !== undefined
  const basis = valueBasisOf(hidePrice, hideCost)
  const valueLabel = VALUE_LABEL[basis === 'cost' ? 'cost' : 'retail']
  const valueCell = (part: Part) => {
    const value = stockValueOf(part, basis)
    return value === null ? <Unknown /> : <Money sar={value / 100} />
  }
  const belowCost = (part: Part) => !hideCost && !hidePrice && sellsBelowCost(priceHalalasOf(part), costHalalasOf(part))

  const columns: Column<Part>[] = [
    { header: 'Part Name', cell: (part) => part.name },
    { header: 'SKU', kind: 'id', cell: (part) => part.sku, to: (part) => `/parts/${encodeURIComponent(part.sku)}` },
    ...(hidePrice
      ? []
      : [
          {
            header: 'Sell Price',
            cell: (part: Part) => (
              <div className="flex flex-col gap-0.5">
                <MaybeHiddenMoney halalas={priceHalalasOf(part)} />
                {belowCost(part) ? <BelowCostWarning /> : null}
              </div>
            ),
          },
        ]),
    ...(hideCost || !knownCost
      ? []
      : [
          {
            header: 'Cost',
            cell: (part: Part) => {
              const cost = costHalalasOf(part)
              return cost === null ? <Unknown /> : <Money sar={cost / 100} />
            },
          },
          {
            header: 'Margin',
            cell: (part: Part) => {
              const cost = costHalalasOf(part)
              const price = priceHalalasOf(part)
              if (cost === null || price === null) return <Unknown />
              return <Money sar={(price - cost) / 100} className="font-semibold text-heading" />
            },
          },
          {
            header: 'Margin %',
            cell: (part: Part) => {
              const cost = costHalalasOf(part)
              const price = priceHalalasOf(part)
              if (cost === null || price === null || price === 0) return <Unknown />
              return (
                <span className="font-mono text-[13px]" dir="ltr">
                  {Math.round(((price - cost) / price) * 100)}%
                </span>
              )
            },
          },
        ]),
    ...(canSetCost
      ? [
          {
            header: 'Action',
            cell: (part: Part) =>
              costHalalasOf(part) === null ? (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`${t('Set cost')} ${part.name}`}
                  onClick={() => onSetCost!(part)}
                >
                  {t('Set cost')}
                </Button>
              ) : null,
          },
        ]
      : []),
    {
      header: valueLabel,
      cell: valueCell,
    },
  ]

  return (
    <Section
      title={t('Pricing & Margin')}
      subtitle={t('Sell price against cost, and what the stock on hand is worth.')}
      toolbar={
        // The same search the Overview tab uses, over the same state — a filter
        // that keeps applying while its box is nowhere on screen is how a table
        // ends up "missing" rows nobody can explain.
        <SearchField
          value={query}
          onChange={onQuery}
          placeholder={t('Search parts...')}
          className="w-full sm:w-[280px]"
        />
      }
    >
      {hideCost ? (
        <ReadOnlyNotice
          message={t('Cost and margin are hidden from your role, so those columns are not shown.')}
        />
      ) : knownCost ? null : (
        <ReadOnlyNotice
          message={t('This dataset carries no cost figures, so margin and stock value cannot be worked out. Sell price is shown.')}
        />
      )}
      {canSetCost && unpriced > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded border border-border bg-chip px-3 py-2 text-[13px] text-body"
        >
          <span>
            {t('Parts with no cost on record')}:{' '}
            <span dir="ltr" className="font-mono">
              {unpriced}
            </span>
          </span>
        </div>
      ) : null}
      <DataTable
        caption="Part pricing and margin"
        className="border-0 shadow-none"
        columns={columns}
        rows={parts}
        rowKey={(part) => part.sku}
        loading={loading}
        mobileCard={(part) => {
          const cost = costHalalasOf(part)
          return (
            <>
              <MobileCardHeader
                title={part.name}
                trailing={
                  hidePrice ? undefined : <MaybeHiddenMoney halalas={priceHalalasOf(part)} />
                }
              />
              <MobileCardRow label={t('SKU')}>
                <span className="font-mono" dir="ltr">
                  {part.sku}
                </span>
              </MobileCardRow>
              {hideCost || (!knownCost && !(canSetCost && cost === null)) ? null : (
                <MobileCardRow label={t('Cost')}>
                  {cost !== null ? (
                    <Money sar={cost / 100} />
                  ) : canSetCost ? (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`${t('Set cost')} ${part.name}`}
                      onClick={() => onSetCost!(part)}
                    >
                      {t('Set cost')}
                    </Button>
                  ) : (
                    <Unknown />
                  )}
                </MobileCardRow>
              )}
              <MobileCardRow label={t(valueLabel)}>{valueCell(part)}</MobileCardRow>
              {belowCost(part) ? <BelowCostWarning /> : null}
            </>
          )
        }}
        empty={
          <EmptyState
            icon="Tag"
            title={t('No parts to price')}
            description={t('Add parts to start tracking stock.')}
          />
        }
      />
    </Section>
  )
}
