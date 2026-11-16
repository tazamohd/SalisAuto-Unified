import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { AppListRow, AppSection } from '@/components/shell/CustomerAppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { marketplaceApi, type MarketplaceCatalogue, type MarketplaceItem } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { AppNotice, LiveOnlyNotice, failureText } from './bits'

/** Customer app · Marketplace (BLK-013).
 *
 *  Was an honest empty state: no customer-facing catalogue existed. It browses
 *  real catalogue rows now (`GET /customer-app/marketplace`): the workshop's own
 *  service list, and the parts and canned-job packages the shop has **chosen**
 *  to show — both carry a `customer_visible` flag that defaults to hidden, and
 *  `r_self` keeps an unflagged row out of a customer's session at the database.
 *
 *  **What is absent, and named.** A price for a *service*: the `services` table
 *  is a list of what the workshop does and has no price column, so none is shown
 *  rather than a zero that reads as free. **Checkout and payment**: there is no
 *  cart, order or charge anywhere in this system. Booking a service or a
 *  package goes through the real appointment flow; a part is asked for at the
 *  workshop. Nothing on this screen pretends to take an order. */

const KIND_LABEL: Record<MarketplaceItem['kind'], string> = {
  service: 'Service',
  package: 'Package',
  part: 'Part',
}

const KIND_ICON: Record<MarketplaceItem['kind'], string> = {
  service: 'Wrench',
  package: 'Package',
  part: 'Cog',
}

const FILTERS = ['all', 'service', 'package', 'part'] as const
type Filter = (typeof FILTERS)[number]

const FILTER_LABEL: Record<Filter, string> = {
  all: 'All',
  service: 'Services',
  package: 'Packages',
  part: 'Parts',
}

export function CustomerAppMarketplace() {
  const { t, language } = usePreferences()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')
  const catalogue = useQuery<MarketplaceCatalogue>({
    queryKey: ['customer-app', 'marketplace'],
    queryFn: () => marketplaceApi!.catalogue(),
    enabled: marketplaceApi !== null,
  })

  const noCheckout = (
    <AppNotice icon="ShoppingBag">
      {t('Nothing is bought or paid for in this app. Book a service or package and the workshop confirms it; ask for a part at your visit.')}
    </AppNotice>
  )

  if (marketplaceApi === null) {
    return (
      <>
        <AppSection title={t('Marketplace')} />
        <LiveOnlyNotice endpoint="customer-app/marketplace" />
        {noCheckout}
      </>
    )
  }
  if (catalogue.isLoading) return <Loading label="Loading..." />
  if (catalogue.isError || !catalogue.data) {
    return <ErrorState description={failureText(catalogue.error, t)} onRetry={() => void catalogue.refetch()} />
  }

  const items = catalogue.data.items.filter((item) => filter === 'all' || item.kind === filter)

  return (
    <>
      <AppSection title={t('Marketplace')} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('Filter the catalogue')}>
        {FILTERS.map((key) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? 'primary' : 'outline'}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {t(FILTER_LABEL[key])}
          </Button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon="ShoppingBag"
          title={t('Nothing to browse yet')}
          description={t('Services, packages and parts appear here once the workshop lists them.')}
        />
      ) : (
        items.map((item) => {
          const name = language === 'ar' && item.nameAr ? item.nameAr : t(item.name)
          const bookable = item.kind !== 'part'
          return (
            <AppListRow
              key={`${item.kind}-${item.id}`}
              icon={KIND_ICON[item.kind]}
              title={name}
              subtitle={
                <>
                  {t(KIND_LABEL[item.kind])}
                  {item.priceHalalas === null ? (
                    <>
                      {' · '}
                      {t('Priced by the workshop')}
                    </>
                  ) : (
                    <>
                      {' · '}
                      <Money sar={fromHalalas(item.priceHalalas)} />
                    </>
                  )}
                  {item.inStock === null ? null : (
                    <>
                      {' · '}
                      {t(item.inStock ? 'In stock' : 'Out of stock')}
                    </>
                  )}
                </>
              }
              trailing={
                bookable ? (
                  <Button size="sm" variant="outline" onClick={() => navigate('/customer-portal/booking')}>
                    <Icon name="CalendarPlus" size={14} />
                    {t('Book')}
                  </Button>
                ) : item.inStock === false ? (
                  <Badge background="var(--tint-orange)" color="var(--salis-orange)">
                    {t('Out of stock')}
                  </Badge>
                ) : null
              }
            />
          )
        })
      )}
      {noCheckout}
    </>
  )
}
