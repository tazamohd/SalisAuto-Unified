// Design: project/workshop-flow/Customers.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { Money } from '@/components/ui/Money'
import { Pagination } from '@/components/ui/Pagination'
import { Search } from '@/components/ui/Search'
import { StatusChip } from '@/components/ui/StatusChip'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCommand, type Command } from '@/components/shell/commands'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { isLive } from '@/data/repository'
import { useDelete, usePagedCollection, type RowOf } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { toHalalas } from '@/screens/finance/money'
import { CustomerFormModal } from './CustomerForm'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { NoMatches, RowActions, useRegistryPage } from './registry-shared'
import { derived, refuseDemoWrite, rowId } from './writes'

/** The staff customer list, drawn to `Customers{,.Mobile}.dc.html` (the
 *  canvas's name and the registry's are the same, `Customers`, at
 *  `/customers`).
 *
 *  Desktop: breadcrumb with the way across to Vehicles, the title with Import
 *  and the one orange action, the key figures, the search with its count and
 *  the type filter, then one row per customer — avatar, name and mobile, how
 *  many vehicles, last visit, lifetime spend, tags, and Call / Open. Phone:
 *  `MobileSubHeader` (back to the dashboard, the registry's size) over one
 *  scroller — search, filter, count, cards — over `MobileActionBar`, whose
 *  primary is the new customer. `/customers` is in `OWNS_MOBILE_CHROME`.
 *
 *  Searched, filtered and paged on the server (DEF-002): the search box sends
 *  `q` (name, mobile and email — the server's search columns for customers)
 *  and the type filter sends `filter[type]`, so both reach every row rather
 *  than the page on screen. The figures and the filter counts are the server's
 *  own `page.total` for one-row reads, and say "+" when that total is a lower
 *  bound (DEF-012).
 *
 *  Not drawn because nothing holds them (recorded in WAVE-0, *Customers*):
 *  the «Active 90 days» and «Service due» figures and the matching filter and
 *  tag (no service-interval source, and last visit is a label, not a date the
 *  server filters on); the «+64 this month» and «412 vehicles» context lines;
 *  the «Balance» filter and column (a customer row carries no balance, and one
 *  invoice read per row is not a list); the «In shop» and «VIP» tags (no open
 *  job count and no loyalty tier on the row); the plate in the search hint and
 *  the car names in the vehicles column (the customer row knows only a count);
 *  the branch name under the title (the session holds only a branch id).
 *
 *  Kept from the screen before the port, because they are what this screen
 *  was for: Edit and Delete on each row, and the lifetime spend where the board
 *  draws the balance, under its own name. «Import» opens the data import
 *  screen, which validates a CSV against the same contract and dry-runs it
 *  first; the old in-page import and export panels were removed, because
 *  neither sent anything anywhere.
 *
 *  Contact details are redacted for technicians, QC and suppliers
 *  (`FIELD_RULES`), so the mobile number and Call are dropped rather than
 *  rendered blank. */
type Customer = RowOf<'customers'>

type TypeFilter = 'all' | 'individual' | 'fleet'

const TYPE_FILTERS: readonly [TypeFilter, string][] = [
  ['all', 'All'],
  ['individual', 'Individuals'],
  ['fleet', 'Corporate'],
]

const NUMBER = new Intl.NumberFormat('en-US')

/** Two letters for the avatar, from the customer's own name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

function profileHref(c: Customer): string {
  return `/customer-detail?id=${encodeURIComponent(rowId(c) ?? c.name)}`
}

/** A one-row read of the registry, for its `page.total`: the registry's size,
 *  or the size of one customer type. */
function useCustomerCount(type?: Exclude<TypeFilter, 'all'>) {
  const counted = usePagedCollection('customers', type ? { pageSize: 1, filter: { type } } : { pageSize: 1 })
  const page = counted.data?.page
  return page ? `${NUMBER.format(page.total)}${page.totalIsLowerBound ? '+' : ''}` : null
}

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline'
const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:text-salis-blue`

function Avatar({ customer }: { customer: Customer }) {
  const fleet = customer.type === 'fleet'
  return (
    <span
      aria-hidden
      className={cn(
        'flex h-10 w-10 flex-shrink-0 items-center justify-center text-sm font-semibold',
        fleet ? 'rounded-[10px] bg-salis-navy text-white' : 'rounded-full bg-chip text-heading',
      )}
    >
      {initialsOf(customer.name)}
    </span>
  )
}

/** The lifetime spend, from the server's halalas where it sent them. */
function Spent({ customer, className }: { customer: Customer; className?: string }) {
  const halalas = customer.totalSpentHalalas ?? toHalalas(customer.spent ?? '')
  return halalas == null ? (
    <span className="text-muted">—</span>
  ) : (
    <Money halalas={halalas} className={cn('font-semibold', halalas > 0 ? 'text-heading' : 'text-muted', className)} />
  )
}

function Tags({ customer }: { customer: Customer }) {
  const { t } = usePreferences()
  return customer.type === 'fleet' ? <StatusChip tone="neutral">{t('Corporate customer')}</StatusChip> : null
}

export function Customers() {
  const { t, tPair, rtl } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const toast = useToast()

  const [type, setType] = useState<TypeFilter>('all')
  const serverFilter = useMemo(() => (type === 'all' ? undefined : { type }), [type])
  const { query, setQuery, rows, total, pagination, firstPage, isLoading, isError, error, refetch } =
    useRegistryPage('customers', serverFilter)
  const remove = useDelete('customers')

  const counts: Record<TypeFilter, string | null> = {
    all: useCustomerCount(),
    individual: useCustomerCount('individual'),
    fleet: useCustomerCount('fleet'),
  }

  /** `undefined` is closed, `null` is "create", a row is "edit that row". The
   *  three-way state is what lets one modal serve both, mounted only while it
   *  is open so a second open starts from the record's values rather than from
   *  whatever the last edit left behind. */
  const [form, setForm] = useState<Customer | null | undefined>(undefined)
  const [doomed, setDoomed] = useState<Customer | undefined>(undefined)

  // Technicians, QC and suppliers may not see customer contact details.
  const hideContact = fieldHidden('Customer contact details')
  const mayCreate = can('customers', 'c')
  const mayEdit = can('customers', 'e')
  const mayDelete = can('customers', 'd')
  /* The command palette's "Add Customer" (N). */
  const commands = useMemo<Command[]>(
    () =>
      mayCreate
        ? [
            {
              id: 'customers:add',
              label: 'Add Customer',
              icon: 'UserPlus',
              group: 'create',
              keywords: ['customer', 'client', 'create', 'new'],
              shortcut: 'N',
              run: () => setForm(null),
            },
          ]
        : [],
    [mayCreate]
  )
  useCommand(commands)

  /* A real import needs `admin:c` on top of the module's `c` (the data import
   * screen's own rule), and the fixture build has nothing to import into. */
  const mayImport = isLive && mayCreate && can('admin', 'c')

  const pickType = (next: TypeFilter) => {
    setType(next)
    firstPage()
  }

  const dial = (c: Customer) => (!hideContact && c.phone ? `tel:${c.phone.replace(/\s+/g, '')}` : null)

  const rowActions = (c: Customer) => (
    <RowActions
      label={c.name}
      onEdit={mayEdit ? () => setForm(c) : undefined}
      onDelete={mayDelete ? () => setDoomed(c) : undefined}
    />
  )

  const addLabel = (
    <>
      <Icon name="Plus" size={16} />
      {t('Add Customer')}
    </>
  )
  const addButton = mayCreate ? (
    <Button size="md" onClick={() => setForm(null)}>
      {addLabel}
    </Button>
  ) : null

  const search = (
    <Search
      value={query}
      onChange={setQuery}
      label="Search"
      placeholder={t('Name, mobile or email')}
      className="h-12 min-w-0 flex-[1_1_320px] bg-card"
    />
  )

  const shownLine = isLoading ? null : (
    <span className="text-[13px] text-muted">
      <span dir="ltr" className="font-mono">{NUMBER.format(rows.length)}</span> {t('of')}{' '}
      <span dir="ltr" className="font-mono">{`${NUMBER.format(total)}${pagination?.totalIsLowerBound ? '+' : ''}`}</span>{' '}
      {t('shown')}
    </span>
  )

  const filters = (
    <ChipGroup label={t('Filter')} className="flex-nowrap overflow-x-auto">
      {TYPE_FILTERS.map(([key, label]) => (
        <Chip
          key={key}
          label={counts[key] == null ? t(label) : `${t(label)} (${counts[key]})`}
          selected={type === key}
          onToggle={() => pickType(key)}
        />
      ))}
    </ChipGroup>
  )

  /* A search or a type filter that matched nothing is fixed by changing it,
   * not by creating a record; `NoMatches` decides on whether either is set. */
  const empty = (
    <NoMatches
      query={query || (type === 'all' ? '' : type)}
      icon="Users"
      title="No customers yet"
      description="Customers are created at check-in or from the portal."
      action={addButton}
    />
  )

  const columns: Column<Customer>[] = [
    {
      header: 'Customer',
      cell: (c) => (
        <span className="flex items-center gap-3">
          <Avatar customer={c} />
          <span className="flex min-w-0 flex-col">
            <Link to={profileHref(c)} className="-my-3 py-3 font-semibold text-heading no-underline hover:text-salis-blue">
              {c.name}
            </Link>
            {hideContact ? null : (
              <span dir="ltr" className="text-start font-mono text-xs text-muted rtl:text-end">
                {c.phone}
              </span>
            )}
          </span>
        </span>
      ),
    },
    { header: 'Vehicles', cell: (c) => <span dir="ltr" className="font-mono">{derived(c.vehicles)}</span> },
    { header: 'Last visit', cell: (c) => <span className="text-muted">{derived(c.last && t(c.last))}</span> },
    { header: 'Total Spent', align: 'end', cell: (c) => <Spent customer={c} /> },
    { header: 'Tags', cell: (c) => <Tags customer={c} /> },
    {
      header: 'Actions',
      align: 'end',
      cell: (c) => {
        const href = dial(c)
        return (
          <span className="flex items-center justify-end gap-1.5">
            {href ? (
              <a
                href={href}
                aria-label={`${t('Call')} ${c.name}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-heading no-underline hover:text-salis-blue"
              >
                <Icon name="Phone" size={18} />
              </a>
            ) : null}
            <Link
              to={profileHref(c)}
              aria-label={`${t('Open')} ${c.name}`}
              className="inline-flex h-10 items-center rounded-lg border border-border px-3.5 text-[13px] font-semibold text-heading no-underline hover:text-salis-blue"
            >
              {t('Open')}
            </Link>
            {rowActions(c)}
          </span>
        )
      },
    },
  ]

  const card = (c: Customer) => (
    <div className="flex items-center gap-2">
      <Link to={profileHref(c)} className="flex min-w-0 flex-1 items-center gap-3 text-body no-underline">
        <Avatar customer={c} />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="flex justify-between gap-2">
            <span className="truncate text-[15px] font-semibold text-heading">{c.name}</span>
            <Spent customer={c} className="text-[13px]" />
          </span>
          <span className="text-xs text-muted">
            {t('Vehicles')}: <span dir="ltr" className="font-mono">{derived(c.vehicles)}</span>
            {c.last ? ` · ${t(c.last)}` : null}
          </span>
          {c.type === 'fleet' ? (
            <span className="flex flex-wrap gap-1">
              <Tags customer={c} />
            </span>
          ) : null}
        </span>
      </Link>
      {rowActions(c)}
    </div>
  )

  const list: ReactNode = isError ? (
    <Card className="p-6">
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Customer records"
      columns={columns}
      rows={rows}
      rowKey={(c) => rowId(c) ?? c.name}
      loading={isLoading}
      /* On the phone the pager sits under the cards, outside the table. */
      pagination={isMobile ? undefined : pagination}
      minWidth={920}
      mobileCard={card}
      empty={empty}
    />
  )

  const modals = (
    <>
      {form !== undefined ? (
        <CustomerFormModal open onClose={() => setForm(undefined)} customer={form ?? undefined} />
      ) : null}
      {doomed ? (
        <DeleteRecordModal
          open
          onClose={() => setDoomed(undefined)}
          kind="Customer"
          name={doomed.name}
          consequences={
            <>
              <Consequence count={doomed.vehicles} label="vehicles stay in the registry" />
              <Consequence label="Job cards and invoices keep their history" />
            </>
          }
          onConfirm={async () => {
            /* A demo build cannot delete: say so instead of reporting a
             * success that never reached the server (SAL-05). */
            refuseDemoWrite(t)
            const id = rowId(doomed)
            if (!id) throw new Error(t('This record has no id, so it cannot be deleted.'))
            if (remove.isPending) return
            await remove.mutateAsync({ id })
            toast.show({ title: t('Customer deleted'), description: doomed.name })
          }}
        />
      ) : null}
    </>
  )

  if (isMobile) {
    const pair = tPair('Customers')
    return (
      <>
        <MobileSubHeader
          backTo="/dashboard"
          title="Customers"
          subtitle={
            <>
              {pair.secondary ? <span lang={rtl ? 'en' : 'ar'}>{`${pair.secondary} · `}</span> : null}
              <span dir="ltr" className="font-mono">
                {counts.all ?? '…'}
              </span>
            </>
          }
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at a
                   phone width, as on the other ported screens. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          <div className="flex flex-col gap-2.5">
            {search}
            {filters}
          </div>
          {shownLine}
          {list}
          {pagination && !isError ? <Pagination {...pagination} /> : null}
        </div>
        {mayCreate ? (
          <MobileActionBar
            primary={
              <Button size="lg" className="w-full" onClick={() => setForm(null)}>
                {addLabel}
              </Button>
            }
          />
        ) : null}
        {modals}
      </>
    )
  }

  const heading = tPair('Customers & vehicles')

  return (
    <>
      <div className="flex w-full max-w-[1240px] flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <nav aria-label={t('Breadcrumb')} className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted">
            <Link to="/dashboard" className="inline-flex min-h-11 items-center text-muted no-underline hover:text-salis-blue">
              {t('Dashboard')}
            </Link>
            <span aria-hidden>/</span>
            <span aria-current="page" className="truncate font-semibold text-heading">
              {t('Customers')}
            </span>
          </nav>
          {can('vehicles', 'v') ? (
            <Link to="/vehicles" className="inline-flex min-h-11 items-center text-sm font-semibold text-link no-underline hover:text-salis-blue">
              {t('Vehicles')}
            </Link>
          ) : null}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 font-display text-[34px] font-bold leading-10 text-heading">{heading.primary}</h1>
            {heading.secondary ? <span lang={rtl ? 'en' : 'ar'} className="text-[15px] text-muted">{heading.secondary}</span> : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {mayImport ? (
              <Link to="/data-import-export" className={LINK_SECONDARY}>
                <Icon name="Upload" size={16} />
                {t('Import')}
              </Link>
            ) : null}
            {addButton}
          </div>
        </div>

        <KpiGrid label="Key figures">
          <KpiCard label={t('Customers')} labelEn="Customers" icon="Users" value={counts.all ?? '…'} />
          <KpiCard label={t('Corporate')} labelEn="Corporate" icon="Building2" value={counts.fleet ?? '…'} />
        </KpiGrid>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {search}
            {shownLine}
          </div>
          {filters}
        </div>

        {list}
      </div>
      {modals}
    </>
  )
}
