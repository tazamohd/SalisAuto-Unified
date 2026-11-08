import { SearchField, Section } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState, PermissionDenied, ReadOnlyNotice } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { type Part, availableOf, priceHalalasOf, costHalalasOf } from './part-row'
import { StockBadge, Qty, Unknown } from './bits'

/* ────────────────────────────────────────────────────────────────── overview */

export function OverviewTab({
  parts,
  loading,
  hidePrice,
  query,
  onQuery,
  onOpen,
}: {
  parts: readonly Part[]
  loading: boolean
  hidePrice: boolean
  query: string
  onQuery: (next: string) => void
  onOpen: (part: Part) => void
}) {
  const { t } = usePreferences()

  const columns: Column<Part>[] = [
    { header: 'Part Name', cell: (part) => part.name },
    { header: 'SKU', cell: (part) => part.sku, code: true },
    { header: 'On Hand', cell: (part) => <Qty value={part.stock} />, code: true },
    {
      header: 'Available',
      cell: (part) => <Qty value={availableOf(part)} muted />,
      code: true,
    },
    { header: 'Reorder At', cell: (part) => <Qty value={part.reorder} muted />, code: true },
    ...(hidePrice
      ? []
      : [
          {
            header: 'Price',
            cell: (part: Part) => <Money sar={priceHalalasOf(part) / 100} />,
          },
        ]),
    { header: 'Stock Status', cell: (part) => <StockBadge part={part} /> },
  ]

  return (
    <Section
      title={t('Inventory Summary')}
      subtitle={t('Quick overview of parts inventory')}
      toolbar={
        <SearchField
          value={query}
          onChange={onQuery}
          placeholder={t('Search parts...')}
          className="w-full sm:w-[280px]"
        />
      }
    >
      <DataTable
        caption="Current stock levels by part"
        className="border-0 shadow-none"
        columns={columns}
        rows={parts}
        rowKey={(part) => part.sku}
        loading={loading}
        onRowClick={onOpen}
        mobileCard={(part) => (
          <>
            <MobileCardHeader title={part.name} trailing={<StockBadge part={part} />} />
            <MobileCardRow label={t('SKU')}>
              <span className="font-mono" dir="ltr">
                {part.sku}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('On Hand')}>
              <span className="font-mono" dir="ltr">
                {part.stock} / {part.reorder}
              </span>
            </MobileCardRow>
            {hidePrice ? null : (
              <MobileCardRow label={t('Price')}>
                <Money
                  sar={priceHalalasOf(part) / 100}
                  className="font-semibold text-heading"
                />
              </MobileCardRow>
            )}
          </>
        )}
        empty={
          <EmptyState
            icon="Package"
            title={t('No parts tracked yet')}
            description={t('Add parts to start tracking stock.')}
          />
        }
      />
    </Section>
  )
}

/* ──────────────────────────────────────────────────────────────────── alerts */

export function AlertsTab({
  parts,
  loading,
  mayEdit,
  onReceive,
}: {
  parts: readonly Part[]
  loading: boolean
  mayEdit: boolean
  onReceive: (part: Part) => void
}) {
  const { t } = usePreferences()

  const shortfall = (part: Part) => Math.max(0, part.reorder - part.stock)

  const columns: Column<Part>[] = [
    { header: 'Part Name', cell: (part) => part.name },
    { header: 'SKU', kind: 'id', cell: (part) => part.sku, to: (part) => `/parts/${encodeURIComponent(part.sku)}` },
    { header: 'On Hand', cell: (part) => <Qty value={part.stock} />, code: true },
    { header: 'Reorder At', cell: (part) => <Qty value={part.reorder} muted />, code: true },
    {
      header: 'Shortfall',
      cell: (part) => (
        <span className="font-mono text-[13px] font-semibold text-salis-orange-ink" dir="ltr">
          {shortfall(part)}
        </span>
      ),
    },
    { header: 'Severity', cell: (part) => <StockBadge part={part} /> },
    ...(mayEdit
      ? [
          {
            header: 'Action',
            cell: (part: Part) => (
              <Button variant="outline" size="sm" onClick={() => onReceive(part)}>
                <Icon name="ArrowDown" size={14} />
                {t('Receive')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  return (
    <Section
      title={t('Low Stock Alerts')}
      subtitle={t('Parts at or below their reorder point, worst shortfall first.')}
    >
      <DataTable
        caption="Low stock alerts"
        className="border-0 shadow-none"
        columns={columns}
        rows={parts}
        rowKey={(part) => part.sku}
        loading={loading}
        mobileCard={(part) => (
          <>
            <MobileCardHeader title={part.name} trailing={<StockBadge part={part} />} />
            <MobileCardRow label={t('SKU')}>
              <span className="font-mono" dir="ltr">
                {part.sku}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('On Hand')}>
              <span className="font-mono" dir="ltr">
                {part.stock} / {part.reorder}
              </span>
            </MobileCardRow>
            <MobileCardRow label={t('Shortfall')}>
              <span className="font-mono font-semibold text-salis-orange-ink" dir="ltr">
                {shortfall(part)}
              </span>
            </MobileCardRow>
            {mayEdit ? (
              <Button variant="outline" size="sm" onClick={() => onReceive(part)}>
                <Icon name="ArrowDown" size={14} />
                {t('Receive')}
              </Button>
            ) : null}
          </>
        )}
        empty={
          <EmptyState
            icon="ShieldCheck"
            title={t('No low stock alerts')}
            description={t('Every part is above its reorder point.')}
          />
        }
      />
    </Section>
  )
}

/* ─────────────────────────────────────────────────────────────── auto-reorder */

/** Reorder rules live in the `reorderRules` collection and are worked on
 *  Parts Auto-Reorder (`/parts-auto-reorder`), which lists them, joins each to
 *  its part's stock and drafts requisitions for the parts that are due. This
 *  tab stays a pointer rather than a second copy of that screen. */
export function AutoReorderTab({ candidates }: { candidates: number }) {
  const { t } = usePreferences()
  return (
    <Section
      title={t('Automatic Reordering')}
      subtitle={t('Rules that raise a purchase order when stock crosses its reorder point.')}
    >
      <EmptyState
        icon="Settings"
        title={t('Manage reorder rules on Parts Auto-Reorder')}
        description={t('Parts Auto-Reorder lists the reorder rule for each part and drafts requisitions for the parts that are due.')}
      />
      <p className="text-center text-[13px] text-muted">
        <span dir="ltr" className="font-mono font-semibold text-salis-orange-ink">
          {candidates}
        </span>{' '}
        {t('parts sit at or below their reorder points right now.')}
      </p>
    </Section>
  )
}

/* ─────────────────────────────────────────────────────────────────── pricing */

export function PricingTab({
  parts,
  loading,
  hidePrice,
  hideCost,
  query,
  onQuery,
}: {
  parts: readonly Part[]
  loading: boolean
  hidePrice: boolean
  hideCost: boolean
  query: string
  onQuery: (next: string) => void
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

  const columns: Column<Part>[] = [
    { header: 'Part Name', cell: (part) => part.name },
    { header: 'SKU', kind: 'id', cell: (part) => part.sku, to: (part) => `/parts/${encodeURIComponent(part.sku)}` },
    ...(hidePrice
      ? []
      : [
          {
            header: 'Sell Price',
            cell: (part: Part) => <Money sar={priceHalalasOf(part) / 100} />,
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
              if (cost === null) return <Unknown />
              const margin = priceHalalasOf(part) - cost
              return <Money sar={margin / 100} className="font-semibold text-heading" />
            },
          },
          {
            header: 'Margin %',
            cell: (part: Part) => {
              const cost = costHalalasOf(part)
              const price = priceHalalasOf(part)
              if (cost === null || price === 0) return <Unknown />
              return (
                <span className="font-mono text-[13px]" dir="ltr">
                  {Math.round(((price - cost) / price) * 100)}%
                </span>
              )
            },
          },
        ]),
    {
      header: 'Stock Value',
      cell: (part) => <Money sar={(priceHalalasOf(part) * part.stock) / 100} />,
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
          message={t('This dataset carries no cost figures, so margin cannot be worked out. Sell price and stock value are shown.')}
        />
      )}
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
                  hidePrice ? undefined : <Money sar={priceHalalasOf(part) / 100} />
                }
              />
              <MobileCardRow label={t('SKU')}>
                <span className="font-mono" dir="ltr">
                  {part.sku}
                </span>
              </MobileCardRow>
              {hideCost || !knownCost ? null : (
                <MobileCardRow label={t('Cost')}>
                  {cost === null ? <Unknown /> : <Money sar={cost / 100} />}
                </MobileCardRow>
              )}
              <MobileCardRow label={t('Stock Value')}>
                <Money sar={(priceHalalasOf(part) * part.stock) / 100} />
              </MobileCardRow>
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
