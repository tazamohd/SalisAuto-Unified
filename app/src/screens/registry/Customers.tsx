// Design: project/workshop-flow/Customers.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { customerRegisterView, type CustomerRegisterView } from '@contract'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Pagination } from '@/components/ui/Pagination'
import { Search } from '@/components/ui/Search'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCommand, type Command } from '@/components/shell/commands'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { isLive } from '@/data/repository'
import { customerRegisterApi, type RegisterCustomer } from '@/data/repository/apis-customer-register'
import { useDelete } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { CustomerFormModal } from './CustomerForm'
import { formatCount, useCustomerFigures, useCustomersList } from './customers-list'
import { Avatar, Balance, CustomerKpis, Spent, Tags, VehiclesOf, hasTags, useLastVisitOf } from './customers-parts'
import { Consequence, DeleteRecordModal } from './DeleteRecordModal'
import { NoMatches, RowActions } from './registry-shared'
import { derived, refuseDemoWrite, rowId } from './writes'

/** The staff customer list, drawn to `Customers{,.Mobile}.dc.html` (the
 *  canvas's name and the registry's are the same, `Customers`, at
 *  `/customers`).
 *
 *  Desktop: breadcrumb with the way across to Vehicles, the title with Import
 *  and the one orange action, the key figures, the search with its count and
 *  the views, then one row per customer: avatar, name and mobile, their car,
 *  last visit, balance, tags, and Call / Open. Phone: the shell's app bar
 *  titled «Customers», then `PhoneBoard`'s `h1` with the registry's size, the
 *  search, views, count and cards, over a `BottomActionBar` whose primary is
 *  the new customer.
 *
 *  With a server everything comes from `GET /customer-register`
 *  (`customers-list.ts`): searched by name, mobile, email or plate, and
 *  narrowed by view, over every row rather than the page on screen. What the
 *  person's role may not read (a balance, a loyalty tier) arrives as null and
 *  is not drawn. The chosen view is in the address (`?view=due`), so the
 *  «Service due» figure is a link and a view survives a reload.
 *
 *  The demo build has no visits, invoices or reminders, so it lists the
 *  fixtures with their type filter and the lifetime spend, and draws neither
 *  the figures nor the views it could only invent.
 *
 *  Two ways in for a new customer. The orange one is the board's: the page
 *  that takes the customer and their car together (`/customers/new`). «Add
 *  Customer» stays beside it for one with no car yet, which that page does
 *  not accept; it is the orange one for a role that may not add vehicles.
 *
 *  Kept from the screen before the port: Edit and Delete on each row.
 *  «Import» opens the data import screen, which dry-runs a file first.
 *
 *  Contact details are redacted for technicians, QC and suppliers
 *  (`FIELD_RULES`), so the mobile number and Call are dropped rather than
 *  rendered blank. */
type Customer = RegisterCustomer

const VIEWS: readonly [CustomerRegisterView, string][] = [
  ['all', 'All'],
  ['individual', 'Individuals'],
  ['fleet', 'Corporate'],
  ['due', 'Service due'],
  ['balance', 'Owing a balance'],
]

function profileHref(c: Customer): string {
  return `/customer-detail?id=${encodeURIComponent(rowId(c) ?? c.name)}`
}

const LINK_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-semibold no-underline'
const LINK_SECONDARY = `${LINK_BUTTON} border-border bg-card text-heading hover:text-salis-blue`
const LINK_PRIMARY = `${LINK_BUTTON} border-salis-orange bg-salis-orange px-5 text-on-orange`

export function Customers() {
  const { t, tPair, rtl } = usePreferences()
  const { can, fieldHidden } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()

  const lastVisitOf = useLastVisitOf()

  const [params, setParams] = useSearchParams()
  const figures = useCustomerFigures()
  const { counts } = figures
  /* An address naming a view this build or this person has no answer for falls
   * back to everyone, rather than to a refusal. */
  const asked = customerRegisterView.catch('all').parse(params.get('view') ?? 'all')
  const mayAsk = {
    all: true,
    individual: true,
    fleet: true,
    due: customerRegisterApi !== null && can('vehicles', 'v'),
    balance: customerRegisterApi !== null && can('invoices', 'v'),
  } satisfies Record<CustomerRegisterView, boolean>
  const view: CustomerRegisterView = mayAsk[asked] ? asked : 'all'
  const pickView = (next: CustomerRegisterView) =>
    setParams(
      (current) => {
        const wanted = new URLSearchParams(current)
        if (next === 'all') wanted.delete('view')
        else wanted.set('view', next)
        return wanted
      },
      { replace: true },
    )

  const { query, setQuery, rows, total, totalIsLowerBound, pagination, isLoading, isError, error, refetch } =
    useCustomersList(view)
  const remove = useDelete('customers')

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

  /* The board's own page takes a customer and their car together. */
  const mayCreateWithCar = mayCreate && can('vehicles', 'c')
  const showsBalance = mayAsk.balance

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
      {/* Two buttons share the phone's bar: only the orange one has room for its icon. */}
      {isMobile && mayCreateWithCar ? null : <Icon name="Plus" size={16} />}
      {t('Add Customer')}
    </>
  )
  const addButton = mayCreate ? (
    <Button
      size={isMobile && !mayCreateWithCar ? 'lg' : 'md'}
      variant={mayCreateWithCar ? 'secondary' : undefined}
      className={isMobile ? 'min-h-[52px] flex-1' : undefined}
      onClick={() => setForm(null)}
    >
      {addLabel}
    </Button>
  ) : null
  const newCustomerLink = mayCreateWithCar ? (
    <Link to="/customers/new" className={cn(LINK_PRIMARY, isMobile && 'min-h-[52px] flex-[1.6] px-3 text-center')}>
      <Icon name="UserPlus" size={16} />
      {t('New customer & vehicle')}
    </Link>
  ) : null

  const search = (
    <Search
      value={query}
      onChange={setQuery}
      label="Search"
      placeholder={t(customerRegisterApi && can('vehicles', 'v') ? 'Name, mobile or plate' : 'Name, mobile or email')}
      className={cn('h-12 min-w-0 bg-card', isMobile ? 'w-full' : 'flex-[1_1_320px]')}
    />
  )

  const shownLine = isLoading ? null : (
    <span className="text-[13px] text-muted">
      <span dir="ltr" className="font-mono">{formatCount(rows.length)}</span> {t('of')}{' '}
      <span dir="ltr" className="font-mono">{`${formatCount(total)}${totalIsLowerBound ? '+' : ''}`}</span>{' '}
      {t('shown')}
    </span>
  )

  const filters = (
    <ChipGroup label={t('Filter')} className="flex-nowrap overflow-x-auto">
      {VIEWS.filter(([key]) => mayAsk[key]).map(([key, label]) => (
        <Chip
          key={key}
          label={counts[key] == null ? t(label) : `${t(label)} (${counts[key]})`}
          selected={view === key}
          onToggle={() => pickView(key)}
        />
      ))}
    </ChipGroup>
  )

  /* A search or a view that matched nothing is fixed by changing it,
   * not by creating a record; `NoMatches` decides on whether either is set. */
  const empty = (
    <NoMatches
      query={query || (view === 'all' ? '' : view)}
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
    { header: 'Vehicles', cell: (c) => <VehiclesOf customer={c} /> },
    { header: 'Last visit', cell: (c) => <span className="text-muted">{derived(lastVisitOf(c))}</span> },
    showsBalance
      ? { header: 'Balance', align: 'end', cell: (c) => <Balance customer={c} /> }
      : { header: 'Total Spent', align: 'end', cell: (c) => <Spent customer={c} /> },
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
              aria-label={`${t('Open profile')} ${c.name}`}
              className="inline-flex h-10 items-center whitespace-nowrap rounded-lg border border-border px-3.5 text-[13px] font-semibold text-heading no-underline hover:text-salis-blue"
            >
              {t('Open profile')}
            </Link>
            {rowActions(c)}
          </span>
        )
      },
    },
  ]

  /* Edit and Delete sit under the text, not beside it: on a phone the two of
   * them leave no room for a whole name and its balance. */
  const card = (c: Customer) => (
    <div className="flex flex-col gap-1">
      <Link to={profileHref(c)} className="flex min-w-0 items-center gap-3 text-body no-underline">
        <Avatar customer={c} />
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          <span className="flex items-baseline justify-between gap-2">
            <bdi className="min-w-0 break-words text-[15px] font-semibold text-heading">{c.name}</bdi>
            {showsBalance ? (
              <Balance customer={c} className="flex-shrink-0 text-[13px]" />
            ) : (
              <Spent customer={c} className="flex-shrink-0 text-[13px]" />
            )}
          </span>
          <span className="text-xs text-muted">
            {c.facts?.vehicleCount == null ? `${t('Vehicles')}: ` : null}
            <VehiclesOf customer={c} />
            {lastVisitOf(c) ? <> · <bdi>{lastVisitOf(c)}</bdi></> : null}
          </span>
        </span>
      </Link>
      <div className="flex items-center justify-between gap-2 ps-[52px]">
        {hasTags(c) ? <Tags customer={c} /> : <span />}
        {rowActions(c)}
      </div>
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
              <Consequence count={doomed.facts?.vehicleCount ?? doomed.vehicles} label="vehicles stay in the registry" />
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
    return (
      <>
        <PhoneBoard
          title="Customers"
          subtitle={
            <span dir="ltr" className="font-mono">
              {counts.all ?? '…'}
            </span>
          }
          actionBar={
            mayCreate ? (
              <div className="flex w-full gap-2">
                {addButton}
                {newCustomerLink}
              </div>
            ) : undefined
          }
        >
          <div className="flex flex-col gap-2.5">
            {search}
            {filters}
          </div>
          {shownLine}
          {list}
          {pagination && !isError ? <Pagination {...pagination} /> : null}
        </PhoneBoard>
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
            {newCustomerLink}
          </div>
        </div>

        <CustomerKpis figures={figures} />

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
