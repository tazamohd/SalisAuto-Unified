import { useMemo, useState } from 'react'
import { FeatureHeader, Section, StatRow, TabBar } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, usePagedCollection, useWholeCollection } from '@/data/useCollection'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { Select } from '@/components/ui/Select'
import { rowId } from '../../registry/writes'
import {
  MEMBER_KIND_OPTIONS,
  MEMBER_STATUS_OPTIONS,
  MemberFormModal,
  MemberRating,
  NetworkBadge,
  OrderParts,
  OrderQty,
  orderPartsLabel,
  type Member,
  type NetworkOrder,
} from './bits'
import { PAGE_SIZE, useNetworkErrors } from './shared'

// ── Members ─────────────────────────────────────────────────────────────────
export function PartsNetworkMembers() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const members = useCollection('partsNetworkMembers')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Member | null>(null)
  const [creating, setCreating] = useState(false)

  const mayCreate = can('network', 'c')
  const mayEdit = can('network', 'e')

  const rows = useMemo(() => {
    const all = members.data ?? []
    const needle = query.trim().toLowerCase()
    if (!needle) return all
    return all.filter(
      (m) =>
        m.name.toLowerCase().includes(needle) ||
        (m.city ?? '').toLowerCase().includes(needle) ||
        (m.contactName ?? '').toLowerCase().includes(needle),
    )
  }, [members.data, query])

  const columns: Column<Member>[] = [
    { header: 'Code', cell: (m) => <span dir="ltr">{m.code}</span> },
    {
      header: 'Member',
      cell: (m) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-heading">{m.name}</span>
          {m.city ? <span className="text-[12px] text-muted">{m.city}</span> : null}
        </div>
      ),
    },
    { header: 'Type', cell: (m) => <NetworkBadge dictionary="memberKind" value={m.kind} /> },
    {
      header: 'Contact',
      cell: (m) => (
        <div className="flex flex-col gap-0.5">
          <span>{m.contactName ?? '—'}</span>
          {m.contactPhone ? (
            <span className="text-[12px] text-muted" dir="ltr">
              {m.contactPhone}
            </span>
          ) : null}
        </div>
      ),
    },
    { header: 'Rating', cell: (m) => <MemberRating rating={m.rating} /> },
    { header: 'Status', cell: (m) => <NetworkBadge dictionary="memberStatus" value={m.status} /> },
    {
      /* Whether this member is also a vendor of record, which is the whole point
       * of the `suppliers` link: the same company, related rather than
       * duplicated. */
      header: 'Vendor',
      cell: (m) =>
        m.supplierId ? (
          <span className="inline-flex items-center gap-1 text-[13px] text-body">
            <Icon name="Link" size={13} className="text-salis-blue" />
            {t('Linked')}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (m: Member) => (
              <Button size="sm" variant="subtle" onClick={() => setEditing(m)}>
                <Icon name="Pencil" size={13} />
                {t('Edit')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  if (members.isError) {
    return <ErrorState description={members.error?.message} onRetry={() => void members.refetch()} />
  }

  return (
    <>
      {isMobile ? (
        <div className="flex flex-col gap-3">
          <MobilePageHeader
            icon="Building2"
            title="Network Members"
            subtitle="Garages, dealers, stores and suppliers you can trade with"
          />
          {mayCreate ? (
            <Button size="lg" className="w-full" onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('Add Member')}
            </Button>
          ) : null}
        </div>
      ) : (
        <FeatureHeader
          icon="Building2"
          title={t('Network Members')}
          subtitle={t('Garages, dealers, stores and suppliers you can trade with')}
          actions={
            mayCreate ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={16} />
                {t('Add Member')}
              </Button>
            ) : null
          }
        />
      )}

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Member, city or contact')}
          aria-label={t('Search network members')}
          inputSize={isMobile ? 'md' : 'sm'}
        />
      </label>

      <DataTable
        caption="Network members"
        columns={columns}
        rows={rows}
        rowKey={(m) => rowId(m) ?? m.code}
        loading={members.isLoading}
        mobileCard={(m) => (
          <>
            <MobileCardHeader
              title={m.name}
              trailing={<NetworkBadge dictionary="memberStatus" value={m.status} />}
            />
            <MobileCardRow label={t('Type')}>
              <NetworkBadge dictionary="memberKind" value={m.kind} />
            </MobileCardRow>
            <MobileCardRow label={t('City')}>{m.city ?? '—'}</MobileCardRow>
            <MobileCardRow label={t('Contact')}>
              {m.contactPhone ? (
                <a href={`tel:${m.contactPhone}`} dir="ltr" className="font-semibold text-salis-blue">
                  {m.contactPhone}
                </a>
              ) : (
                m.contactName ?? '—'
              )}
            </MobileCardRow>
            {mayEdit ? (
              <Button size="lg" variant="subtle" className="w-full" onClick={() => setEditing(m)}>
                <Icon name="Pencil" size={14} />
                {t('Edit')}
              </Button>
            ) : null}
          </>
        )}
        empty={
          <EmptyState
            icon="Building2"
            title={t(
              (members.data ?? []).length === 0 ? 'No network members yet' : 'No members match the search',
            )}
            description={t('Add the garages, dealers and suppliers you source parts from.')}
          />
        }
      />

      {creating ? <MemberFormModal open onClose={() => setCreating(false)} /> : null}
      {editing ? (
        <MemberFormModal open onClose={() => setEditing(null)} existingRecord={editing} />
      ) : null}
    </>
  )
}

// ── Parts supply network (partners, fulfilment, shipments) ───────────────────
/** The group-buying and fulfilment view over the same four collections. The
 *  design's fourth tab was partner *warehouse stock*, which would need to read
 *  another organization's inventory — exactly the cross-tenant read this
 *  architecture does not support and this change refused to fake — so it is
 *  gone rather than rendered empty for ever. The three tabs that remain are all
 *  real. */
export function PartsSupplyNetwork() {
  const { t } = usePreferences()
  const [tab, setTab] = useState('partners')
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const isMobile = useIsMobile()

  const tabs = [
    { id: 'partners', label: 'Network Partners', icon: 'Users' },
    { id: 'fulfillment', label: 'Fulfillment Orders', icon: 'Package' },
    { id: 'shipments', label: 'Shipments', icon: 'Truck' },
  ]

  const query = useDebouncedValue(search.trim(), 250)

  /* The partner list is the server's search over this organization's own
   * members, and the server's filters: `kind` and `status` are filterable
   * columns and the free-text search covers the code, the name, the city and
   * the contact. A partner past the first page is therefore still findable,
   * which a search over the page the screen happened to hold could never
   * be. */
  const members = usePagedCollection(
    'partsNetworkMembers',
    {
      q: query || undefined,
      filter: { ...(kind ? { kind } : {}), ...(status ? { status } : {}) },
      page,
      pageSize: PAGE_SIZE,
    },
    { keepPrevious: true },
  )
  const orders = useCollection('partsNetworkOrders')
  const memberRows = members.data?.rows ?? []
  const orderRows = orders.data ?? []
  /* Fulfilment is what this workshop supplies to the network — the `inbound`
   * direction — and shipments are whatever is on the road in either. */
  const fulfilment = orderRows.filter((o) => o.direction === 'inbound')
  const shipments = orderRows.filter((o) => o.status === 'shipped')
  const failure = useNetworkErrors(members, orders)

  /* The figures are the server's counts where the server can count them, and
   * a whole-collection read where it cannot: a member that is also a vendor
   * of record has no filterable column, so counting it means reading every
   * member rather than one page of them. */
  const activePartners = usePagedCollection('partsNetworkMembers', {
    filter: { status: 'active' },
    pageSize: 1,
  })
  const placedInbound = usePagedCollection('partsNetworkOrders', {
    filter: { direction: 'inbound', status: 'placed' },
    pageSize: 1,
  })
  const shippedInbound = usePagedCollection('partsNetworkOrders', {
    filter: { direction: 'inbound', status: 'shipped' },
    pageSize: 1,
  })
  const shippedOrders = usePagedCollection('partsNetworkOrders', {
    filter: { status: 'shipped' },
    pageSize: 1,
  })
  const everyMember = useWholeCollection('partsNetworkMembers')

  const orderColumns: Column<NetworkOrder>[] = [
    { header: 'Order', cell: (o) => <span dir="ltr">{o.code}</span> },
    { header: 'Member', cell: (o) => o.memberName },
    /* An order of several lines lists each with its own quantity. */
    { header: 'Part', cell: (o) => <OrderParts order={o} /> },
    { header: 'Qty', cell: (o) => <OrderQty order={o} /> },
    { header: 'Total', cell: (o) => <span dir="ltr">{o.total}</span> },
    { header: 'Status', cell: (o) => <NetworkBadge dictionary="orderStatus" value={o.status} /> },
    { header: 'Expected', cell: (o) => o.expectedAt ?? '—' },
  ]

  const orderTable = (rows: readonly NetworkOrder[], caption: string, emptyTitle: string, icon: string) => (
    <DataTable
      caption={caption}
      columns={orderColumns}
      rows={rows}
      rowKey={(o) => rowId(o) ?? o.code}
      loading={orders.isLoading}
      mobileCard={(o) => (
        <>
          <MobileCardHeader
            title={orderPartsLabel(o, t)}
            trailing={<NetworkBadge dictionary="orderStatus" value={o.status} />}
          />
          <MobileCardRow label={t('Member')}>{o.memberName}</MobileCardRow>
          <MobileCardRow label={t('Total')}>{o.total}</MobileCardRow>
        </>
      )}
      empty={<EmptyState icon={icon} title={t(emptyTitle)} />}
    />
  )

  if (failure) return <ErrorState description={failure} onRetry={() => void orders.refetch()} />

  return (
    <>
      {isMobile ? (
        <>
          <MobilePageHeader
            icon="Network"
            title="Parts Supply Network"
            subtitle="Network partners, fulfilment and shipment tracking"
          />
          {/* The three views as the phone's sideways-scrolling filter rail,
           * each with its row count, instead of the desktop pill tabs. */}
          <MobileFilterPills
            label="Section tabs"
            active={tab}
            onPick={setTab}
            pills={[
              { id: 'partners', label: 'Network Partners', count: memberRows.length },
              { id: 'fulfillment', label: 'Fulfillment Orders', count: fulfilment.length },
              { id: 'shipments', label: 'Shipments', count: shipments.length },
            ]}
          />
        </>
      ) : (
        <>
          <FeatureHeader
            icon="Network"
            title={t('Parts Supply Network')}
            subtitle={t('Network partners, fulfilment and shipment tracking')}
          />

          <TabBar tabs={tabs} value={tab} onChange={setTab} />
        </>
      )}

      <StatRow
        stats={[
          {
            label: 'Partners',
            value: activePartners.data?.page.total ?? 0,
            caption: 'Connected',
            highlight: true,
          },
          {
            label: 'Open Fulfilments',
            value:
              (placedInbound.data?.page.total ?? 0) + (shippedInbound.data?.page.total ?? 0),
            caption: 'In progress',
            tone: 'info',
          },
          {
            label: 'In Transit',
            value: shippedOrders.data?.page.total ?? 0,
            caption: 'Shipments',
            tone: 'info',
          },
          {
            label: 'Suppliers Linked',
            value: (everyMember.data ?? []).filter((m) => m.supplierId !== null).length,
            caption: 'Also vendors of record',
          },
        ]}
      />

      {tab === 'partners' && (
        <Section title={t('Network Partners')}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder={t('Partner name or code')}
                aria-label={t('Search partners')}
                inputSize="sm"
              />
            </label>
            <label className="flex flex-col gap-1 sm:w-44">
              <span className="text-[11px] font-medium text-muted">{t('Type')}</span>
              <Select
                size="sm"
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value)
                  setPage(1)
                }}
                className="w-full text-[13px]"
                aria-label={t('Type')}
              >
                <option value="">{t('All')}</option>
                {MEMBER_KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1 sm:w-44">
              <span className="text-[11px] font-medium text-muted">{t('Status')}</span>
              <Select
                size="sm"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value)
                  setPage(1)
                }}
                className="w-full text-[13px]"
                aria-label={t('Status')}
              >
                <option value="">{t('All')}</option>
                {MEMBER_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <DataTable
            caption="Network partners"
            columns={[
              { header: 'Code', cell: (m: Member) => <span dir="ltr">{m.code}</span> },
              { header: 'Partner', cell: (m: Member) => m.name },
              { header: 'Type', cell: (m: Member) => <NetworkBadge dictionary="memberKind" value={m.kind} /> },
              { header: 'City', cell: (m: Member) => m.city ?? '—' },
              { header: 'Rating', cell: (m: Member) => <MemberRating rating={m.rating} /> },
              { header: 'Status', cell: (m: Member) => <NetworkBadge dictionary="memberStatus" value={m.status} /> },
            ]}
            rows={memberRows}
            rowKey={(m) => rowId(m) ?? m.code}
            loading={members.isLoading}
            pagination={
              (members.data?.page.total ?? 0) > PAGE_SIZE
                ? {
                    page,
                    pageSize: PAGE_SIZE,
                    total: members.data?.page.total ?? 0,
                    totalIsLowerBound: members.data?.page.totalIsLowerBound,
                    onPageChange: setPage,
                  }
                : undefined
            }
            mobileCard={(m) => (
              <>
                <MobileCardHeader
                  title={m.name}
                  trailing={<NetworkBadge dictionary="memberStatus" value={m.status} />}
                />
                <MobileCardRow label={t('City')}>{m.city ?? '—'}</MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Users" title={t('No network partners')} />}
          />
        </Section>
      )}
      {tab === 'fulfillment' && (
        <Section
          title={t('Fulfillment Orders')}
          subtitle={t('Orders this workshop is supplying to other members')}
        >
          {orderTable(fulfilment, 'Fulfilment orders', 'No fulfillment orders', 'Package')}
        </Section>
      )}
      {tab === 'shipments' && (
        <Section title={t('Shipments')}>
          {orderTable(shipments, 'Network shipments', 'No shipments in transit', 'Truck')}
        </Section>
      )}
    </>
  )
}
