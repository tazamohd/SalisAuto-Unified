// Design: project/workshop-flow/Suppliers.dc.html (and .Mobile)
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { MAX_PAGE_SIZE, usePagedCollection } from '@/data/useCollection'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PartnerAccountingCard } from '@/screens/registry/PartnerAccountingCard'
import { SupplierFormView } from './SupplierForm'
import {
  LIST_ROUTE,
  ScorecardHead,
  ScorecardRow,
  SupplierDetail,
  SupplierFigures,
  supplierKey,
  useNewSupplier,
  useSupplierInsights,
  type Supplier,
} from './suppliers-board'

/** Suppliers (`/suppliers`) — the workshop-flow board
 *  `Suppliers{,.Mobile}.dc.html`: figures, a scorecard of suppliers and the
 *  selected supplier's panel.
 *
 *  The directory is the workshop's own (BLK-004), read through the repository
 *  seam from `suppliers` — `GET /procurement/suppliers`, the vendor directory
 *  purchase orders are raised against. It is searched on the server (`q`
 *  over code, name, Arabic name and contact) at the page-size ceiling, and
 *  the figures' counts are the server's own `page.total` for one-row pages,
 *  so nothing is counted from the page on screen.
 *
 *  WHAT IS REAL beyond the directory (`useSupplierInsights`): committed
 *  orders, spend and ordered → received lead time per supplier this year
 *  from the procurement summary, and payables and overdue bills from the
 *  accounts-payable summary — each shown only where the build is live and
 *  the role may read it, and left out rather than drawn as zero otherwise.
 *
 *  Left out because nothing can serve them, recorded in WAVE-0: on-time
 *  delivery %, the price index against the market, the returns rate, the
 *  Preferred / Watch tiers, supplier categories, the «below target» note and
 *  the suggestion strip. A supplier row is a code, names, a contact and an
 *  active flag; there is no rating, category or score behind it anywhere in
 *  the schema, and the procurement report says so on the wire.
 *
 *  A code opens the supplier's partner form (`?supplier=<code>`,
 *  `SupplierForm.tsx`, finance F1-05), and «Accounting» its partner card in
 *  a drawer.
 *
 *  Phone: `MobileSubHeader` back to Inventory with the active count, one
 *  scroller (figures, search, scorecard, the selected supplier), and «New
 *  supplier» in `MobileActionBar` for a role that may add one. */
export function SuppliersList() {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const [params] = useSearchParams()
  const supplierRef = params.get('supplier')

  const [search, setSearch] = useState('')
  const q = useDebouncedValue(search.trim())
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [accountingFor, setAccountingFor] = useState<Supplier | null>(null)
  const adding = useNewSupplier(setPickedKey)

  /* Not read while the partner form (`?supplier=`) has the page. */
  const listing = !supplierRef
  const list = usePagedCollection(
    'suppliers',
    { q: q || undefined, pageSize: MAX_PAGE_SIZE, sort: 'name:asc' },
    { keepPrevious: true, enabled: listing },
  )
  const total = usePagedCollection('suppliers', { pageSize: 1 }, { enabled: listing })
  const activeTotal = usePagedCollection('suppliers', { pageSize: 1, filter: { status: 'active' } }, { enabled: listing })
  const insights = useSupplierInsights()

  if (supplierRef) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <SupplierFormView supplierRef={supplierRef} listHref={LIST_ROUTE} />
      </div>
    )
  }

  const rows = list.data?.rows ?? []
  const listed = list.data?.page
  const selected = rows.find((s) => supplierKey(s) === pickedKey) ?? rows[0] ?? null

  const count = (page: { total: number; totalIsLowerBound?: boolean } | undefined) =>
    page ? `${page.total.toLocaleString('en-US')}${page.totalIsLowerBound ? '+' : ''}` : '…'
  const activeCount = count(activeTotal.data?.page)
  const inactiveCount =
    total.data && activeTotal.data && !total.data.page.totalIsLowerBound && !activeTotal.data.page.totalIsLowerBound
      ? (total.data.page.total - activeTotal.data.page.total).toLocaleString('en-US')
      : '…'

  const newSupplier = adding.button(isMobile ? 'lg' : 'md')

  const searchBox = (
    <Search
      value={search}
      onChange={setSearch}
      placeholder={t('Search suppliers...')}
      className={isMobile ? 'w-full' : 'w-full sm:w-[320px]'}
      compact
    />
  )

  const shownLine =
    listed && listed.total > rows.length ? (
      <p className="m-0 text-xs text-muted">
        <span dir="ltr" className="font-mono">
          {rows.length.toLocaleString('en-US')}
        </span>{' '}
        {t('of')}{' '}
        <span dir="ltr" className="font-mono">
          {count(listed)}
        </span>{' '}
        {t('shown')}
      </p>
    ) : null

  /* The four states. Loading and error are the directory's own; the empty
   * state distinguishes an empty directory from a search that matched
   * nothing. */
  const state = list.isLoading ? (
    <Loading label={t('Loading suppliers...')} />
  ) : list.isError ? (
    <ErrorState description={list.error?.message} onRetry={() => void list.refetch()} />
  ) : rows.length === 0 ? (
    q ? (
      <EmptyState icon="Search" title="No suppliers found" description="Try a code, a name or a contact." />
    ) : (
      <EmptyState
        icon="Building2"
        title="No suppliers added yet"
        description="Suppliers you add here are the ones purchase orders are raised against."
        action={newSupplier ?? undefined}
      />
    )
  ) : null

  const scorecard = (
    <section aria-labelledby="supplier-scorecard" className="flex flex-col gap-1.5 rounded-xl border border-border bg-card px-5 py-4">
      <h2 id="supplier-scorecard" className="m-0 mb-1 text-base font-bold text-heading">
        {t('Scorecard')}
      </h2>
      {isMobile ? null : <ScorecardHead insights={insights} />}
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {rows.map((supplier) => (
          <li key={supplierKey(supplier)}>
            <ScorecardRow
              supplier={supplier}
              insights={insights}
              selected={selected !== null && supplierKey(selected) === supplierKey(supplier)}
              onSelect={() => setPickedKey(supplierKey(supplier))}
              phone={isMobile}
            />
          </li>
        ))}
      </ul>
      {shownLine}
    </section>
  )

  const detail = selected ? (
    <SupplierDetail supplier={selected} insights={insights} onAccounting={() => setAccountingFor(selected)} />
  ) : null

  const overlays = (
    <>
      <Drawer
        open={accountingFor !== null}
        onClose={() => setAccountingFor(null)}
        title={accountingFor ? `${t('Accounting')} · ${accountingFor.name}` : t('Accounting')}
        width="w-full sm:w-[560px]"
      >
        {accountingFor ? <PartnerAccountingCard partnerId={accountingFor.partnerId} side="supplier" /> : null}
      </Drawer>
      {adding.modal}
    </>
  )

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/inventory"
          title={t('Suppliers')}
          subtitle={
            <>
              <span dir="ltr" className="font-mono">
                {activeCount}
              </span>{' '}
              {t('Active')}
            </>
          }
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at
                   a phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          <SupplierFigures active={activeCount} inactive={inactiveCount} insights={insights} className="grid-cols-2 gap-3" />
          {searchBox}
          {state ?? (
            <>
              {scorecard}
              {detail}
            </>
          )}
        </div>
        {newSupplier ? <MobileActionBar primary={newSupplier} /> : null}
        {overlays}
      </>
    )
  }

  return (
    <div className="flex w-full max-w-[1240px] animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Link to="/inventory" className="text-muted no-underline hover:text-salis-blue">
          {t('Inventory')}
        </Link>
        <span aria-hidden>/</span>
        <span aria-current="page" className="font-semibold text-heading">
          {t('Suppliers')}
        </span>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{t('Suppliers')}</h1>
          <span className="text-[15px] text-muted">{t('Supplier directory')}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {canScreen('Accounts-Payable') ? (
            <Link
              to="/accounts-payable"
              className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-sm font-semibold text-heading no-underline hover:text-salis-blue hover:no-underline"
            >
              {t('Supplier bills')}
            </Link>
          ) : null}
          {newSupplier}
        </div>
      </div>
      <SupplierFigures active={activeCount} inactive={inactiveCount} insights={insights} />
      {searchBox}
      {state ?? (
        <div className="flex flex-wrap items-start gap-6">
          <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-4">{scorecard}</div>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">{detail}</div>
        </div>
      )}
      {overlays}
    </div>
  )
}
