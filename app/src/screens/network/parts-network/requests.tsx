import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState, ReadOnlyNotice } from '@/components/ui/States'
import { PhoneBoard } from '@/components/shell/BoardPage'
import {
  MobileActionBar,
  MobileCard,
  MobileCardHeader,
  MobileCardRow,
  MobileList,
} from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RepositoryError, useCollection, useDelete, useUpdate } from '@/data/useCollection'
import { rowId } from '../../registry/writes'
import { NetworkBadge, QuotationFormModal, type NetworkRequest } from './bits'
import { useNetworkErrors } from './shared'

// ── Dashboard ───────────────────────────────────────────────────────────────
export function PartsNetworkDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const members = useCollection('partsNetworkMembers')
  const requests = useCollection('partsNetworkRequests')
  const quotations = useCollection('partsNetworkQuotations')
  const orders = useCollection('partsNetworkOrders')

  const memberRows = members.data ?? []
  const requestRows = requests.data ?? []
  const quotationRows = quotations.data ?? []
  const orderRows = orders.data ?? []
  const failure = useNetworkErrors(members, requests, quotations, orders)

  const stats: Stat[] = useMemo(
    () => [
      {
        label: 'Network Members',
        value: memberRows.filter((m) => m.status === 'active').length,
        caption: 'Active partners',
        highlight: true,
      },
      {
        label: 'Open Requests',
        value: requestRows.filter((r) => r.direction === 'outgoing' && r.status === 'open').length,
        caption: 'Awaiting quotes',
        tone: 'info',
      },
      {
        label: 'Pending Quotations',
        value: quotationRows.filter((q) => q.status === 'pending').length,
        caption: 'To compare',
        tone: quotationRows.some((q) => q.status === 'pending') ? 'warning' : 'info',
      },
      {
        label: 'Orders In Transit',
        value: orderRows.filter((o) => o.status === 'shipped').length,
        caption: 'Shipped, not received',
        tone: 'info',
      },
    ],
    [memberRows, requestRows, quotationRows, orderRows],
  )

  const incomingCount = requestRows.filter((r) => r.direction === 'incoming' && r.status === 'open').length

  const actions = [
    {
      title: 'Request Quotation',
      desc: 'Send a new part price request to the network',
      cta: 'Send Request',
      to: '/parts-network/send-request',
      icon: 'Send',
    },
    {
      title: 'View Incoming Requests',
      desc: 'Respond to quotation requests from other garages',
      cta: 'View Requests',
      to: '/parts-network/incoming',
      icon: 'Inbox',
    },
  ]

  if (failure) return <ErrorState description={failure} onRetry={() => void requests.refetch()} />

  /* The table is the same on both layouts: at 860px and below ~DataTable~
   * renders the card list the ~mobileCard~ describes instead of the columns,
   * so the phone reads the same five requests the wide screen lists. */
  const latestRequests = (
    <DataTable
      caption="Latest network requests"
      columns={[
        {
          header: 'Request',
          kind: 'id',
          cell: (r: NetworkRequest) => r.code,
          to: (r: NetworkRequest) => `/parts-quotes/${encodeURIComponent(r.code)}`,
        },
        { header: 'Part', cell: (r: NetworkRequest) => <PartSummary request={r} /> },
        { header: 'Qty', cell: (r: NetworkRequest) => r.qty },
        { header: 'Urgency', cell: (r: NetworkRequest) => <NetworkBadge dictionary="urgency" value={r.urgency} /> },
        { header: 'Status', cell: (r: NetworkRequest) => <NetworkBadge dictionary="requestStatus" value={r.status} /> },
        { header: 'Quotes', cell: (r: NetworkRequest) => r.quotationCount },
      ]}
      rows={requestRows.slice(0, 5)}
      rowKey={(r) => rowId(r) ?? r.code}
      loading={requests.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.partName}
            trailing={<NetworkBadge dictionary="requestStatus" value={r.status} />}
          />
          <MobileCardRow label={t('Request')}>
            <Link
              to={`/parts-quotes/${encodeURIComponent(r.code)}`}
              className="font-mono text-salis-blue no-underline hover:underline"
            >
              {r.code}
            </Link>
          </MobileCardRow>
          <MobileCardRow label={t('Quantity')}>{r.qty}</MobileCardRow>
          <MobileCardRow label={t('Urgency')}>
            <NetworkBadge dictionary="urgency" value={r.urgency} />
          </MobileCardRow>
          <MobileCardRow label={t('Quotes')}>{r.quotationCount}</MobileCardRow>
        </>
      )}
      empty={
        <EmptyState
          icon="Network"
          title={t('No network activity yet')}
          description={t('Send a part request to the network and quotations will appear here.')}
        />
      }
    />
  )

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The shell's app bar is the top of the viewport on a phone, so this screen
   * draws its title block and nothing else above it — no second shell header
   * under the app bar's. The four figures become cards a thumb can read, the
   * two actions stack, and the requests stay the same five rows. */
  if (isMobile) {
    return (
      <PhoneBoard
        title="Parts Network"
        subtitle="Source parts from garages, dealers and suppliers across the network"
      >
        <MobileList>
          {stats.map((stat) => {
            const attention = stat.tone === 'warning'
            return (
              <MobileCard key={stat.label}>
                <MobileCardHeader
                  title={stat.label}
                  trailing={
                    <span className="flex items-center gap-1.5">
                      {attention ? (
                        <Icon name="AlertTriangle" size={16} className="text-salis-orange-ink" />
                      ) : null}
                      <span
                        className={
                          'font-mono text-[22px] font-semibold leading-none ' +
                          (attention ? 'text-salis-orange-ink' : 'text-heading')
                        }
                      >
                        {stat.value}
                      </span>
                    </span>
                  }
                />
                {stat.caption ? <MobileCardRow>{t(stat.caption)}</MobileCardRow> : null}
              </MobileCard>
            )
          })}
        </MobileList>

        <MobileList>
          {actions.map((action) => (
            <MobileCard key={action.title}>
              <MobileCardHeader
                leading={
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="flex flex-shrink-0 rounded-[10px] bg-salis-blue/[.09] p-2.5 text-salis-blue">
                      <Icon name={action.icon} size={20} />
                    </span>
                    <span className="min-w-0 truncate text-sm font-semibold text-heading">
                      {t(action.title)}
                    </span>
                  </span>
                }
              />
              <p className="m-0 text-[13px] text-muted">{t(action.desc)}</p>
              {action.to === '/parts-network/incoming' && incomingCount > 0 ? (
                <p className="m-0 text-[13px] font-semibold text-heading">
                  {incomingCount} {t('awaiting a reply')}
                </p>
              ) : null}
              <Link
                to={action.to}
                className="inline-flex h-11 items-center gap-2 rounded bg-salis-gradient px-3.5 font-action text-[13px] font-semibold text-white no-underline shadow-[0_4px_12px_rgba(10,94,215,.25)] hover:text-white hover:no-underline"
              >
                {t(action.cta)}
                <Icon name="ArrowRight" size={14} />
              </Link>
            </MobileCard>
          ))}
        </MobileList>

        <div className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-xl font-bold leading-7 text-heading">
            {t('Latest Requests')}
          </h2>
          {latestRequests}
        </div>
      </PhoneBoard>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Network"
        title={t('Parts Network')}
        subtitle={t('Source parts from garages, dealers and suppliers across the network')}
      />

      <StatRow stats={stats} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {actions.map((action) => (
          <Card key={action.title} className="flex items-start gap-4 rounded-lg p-5">
            <span className="flex flex-shrink-0 rounded-[10px] bg-salis-blue/[.09] p-2.5 text-salis-blue">
              <Icon name={action.icon} size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-heading">{t(action.title)}</h2>
              <p className="mt-1 text-[13px] text-muted">{t(action.desc)}</p>
              {action.to === '/parts-network/incoming' && incomingCount > 0 ? (
                <p className="mt-1 text-[13px] font-semibold text-heading">
                  {incomingCount} {t('awaiting a reply')}
                </p>
              ) : null}
              <Link
                to={action.to}
                className="mt-3 inline-flex h-9 items-center gap-2 rounded bg-salis-gradient px-3.5 font-action text-[13px] font-semibold text-white no-underline shadow-[0_4px_12px_rgba(10,94,215,.25)] hover:text-white hover:no-underline"
              >
                {t(action.cta)}
                <Icon name="ArrowRight" size={14} />
              </Link>
            </div>
          </Card>
        ))}
      </div>

      <Section title={t('Latest Requests')}>{latestRequests}</Section>
    </>
  )
}

// ── My requests ─────────────────────────────────────────────────────────────
export function PartsNetworkRequests() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const { confirm } = useModal()
  const update = useUpdate('partsNetworkRequests')
  const remove = useDelete('partsNetworkRequests')
  const requests = useCollection('partsNetworkRequests')
  const members = useCollection('partsNetworkMembers')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const mayEdit = can('network', 'e')
  const mayDelete = can('network', 'd')
  const mayCreate = can('network', 'c')

  const rows = useMemo(() => {
    const outgoing = (requests.data ?? []).filter((r) => r.direction === 'outgoing')
    const needle = query.trim().toLowerCase()
    if (!needle) return outgoing
    return outgoing.filter(
      (r) =>
        r.partName.toLowerCase().includes(needle) ||
        r.code.toLowerCase().includes(needle) ||
        (r.partNumber ?? '').toLowerCase().includes(needle),
    )
  }, [requests.data, query])

  const move = async (request: NetworkRequest, status: NetworkRequest['status'], message: string) => {
    const id = rowId(request)
    if (!id) return
    setBusyId(id)
    try {
      await update.mutateAsync({ id, patch: { status } as Partial<NetworkRequest> })
      toast.show({ title: t(message), description: request.partName })
    } catch (cause) {
      toast.show({
        title: t('Could not update request'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (request: NetworkRequest) => {
    const id = rowId(request)
    if (!id) return
    const agreed = await confirm({
      title: t('Delete Request?'),
      description: `${request.code} — ${request.partName}`,
      icon: 'Trash2',
      confirmLabel: t('Delete'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    setBusyId(id)
    try {
      await remove.mutateAsync({ id })
      toast.show({ title: t('Request deleted'), description: request.code })
    } catch (cause) {
      toast.show({
        title: t('Could not delete request'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusyId(null)
    }
  }

  const columns: Column<NetworkRequest>[] = [
    {
      header: 'Request',
      kind: 'id',
      cell: (r) => r.code,
      // An outgoing request is compared and ordered on its quotes screen.
      to: (r) => `/parts-quotes/${encodeURIComponent(r.code)}`,
    },
    {
      header: 'Part',
      cell: (r) => (
        <div className="flex flex-col gap-0.5">
          <PartSummary request={r} className="font-semibold text-heading" />
          {r.partNumber ? (
            <span className="text-[12px] text-muted" dir="ltr">
              {r.partNumber}
            </span>
          ) : null}
        </div>
      ),
    },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Sent To', cell: (r) => r.memberName ?? t('Whole network') },
    { header: 'Urgency', cell: (r) => <NetworkBadge dictionary="urgency" value={r.urgency} /> },
    { header: 'Status', cell: (r) => <NetworkBadge dictionary="requestStatus" value={r.status} /> },
    { header: 'Quotes', cell: (r) => r.quotationCount },
    { header: 'Needed By', cell: (r) => r.neededBy ?? '—' },
    ...(mayEdit || mayDelete
      ? [
          {
            header: 'Actions',
            cell: (r: NetworkRequest) => (
              <div className="flex items-center gap-2">
                {mayEdit && (r.status === 'open' || r.status === 'quoted') ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void move(r, 'cancelled', 'Request cancelled')}
                    disabled={busyId === rowId(r)}
                  >
                    <Icon name="X" size={13} />
                    {t('Cancel')}
                  </Button>
                ) : null}
                {mayEdit && r.status === 'ordered' ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void move(r, 'closed', 'Request closed')}
                    disabled={busyId === rowId(r)}
                  >
                    <Icon name="Check" size={13} />
                    {t('Close')}
                  </Button>
                ) : null}
                {mayDelete ? (
                  <Button
                    size="sm"
                    variant="subtle"
                    onClick={() => void handleDelete(r)}
                    disabled={busyId === rowId(r)}
                  >
                    <Icon name="Trash2" size={13} />
                    {t('Delete')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  if (requests.isError) {
    return <ErrorState description={requests.error?.message} onRetry={() => void requests.refetch()} />
  }

  /* The same table on both layouts: below 860px ~DataTable~ renders the card
   * list the ~mobileCard~ describes instead of the columns, and that card
   * carries the row's own actions — cancel, close and delete — so a phone
   * reaches everything the wide screen's Actions column offers. */
  const requestsTable = (
    <DataTable
      caption="Network requests sent"
      columns={columns}
      rows={rows}
      rowKey={(r) => rowId(r) ?? r.code}
      loading={requests.isLoading || members.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.partName}
            trailing={<NetworkBadge dictionary="requestStatus" value={r.status} />}
          />
          <MobileCardRow label={t('Request')}>
            <Link
              to={`/parts-quotes/${encodeURIComponent(r.code)}`}
              className="font-mono text-salis-blue no-underline hover:underline"
            >
              {r.code}
            </Link>
          </MobileCardRow>
          <MobileCardRow label={t('Quantity')}>{r.qty}</MobileCardRow>
          {r.lineCount > 1 ? <MobileCardRow label={t('Part lines')}>{r.lineCount}</MobileCardRow> : null}
          <MobileCardRow label={t('Quotes')}>{r.quotationCount}</MobileCardRow>
          {r.neededBy ? <MobileCardRow label={t('Needed By')}>{r.neededBy}</MobileCardRow> : null}
          {r.memberName ? <MobileCardRow label={t('Sent To')}>{r.memberName}</MobileCardRow> : null}
          {mayEdit || mayDelete ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {mayEdit && (r.status === 'open' || r.status === 'quoted') ? (
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => void move(r, 'cancelled', 'Request cancelled')}
                  disabled={busyId === rowId(r)}
                >
                  <Icon name="X" size={13} />
                  {t('Cancel')}
                </Button>
              ) : null}
              {mayEdit && r.status === 'ordered' ? (
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => void move(r, 'closed', 'Request closed')}
                  disabled={busyId === rowId(r)}
                >
                  <Icon name="Check" size={13} />
                  {t('Close')}
                </Button>
              ) : null}
              {mayDelete ? (
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => void handleDelete(r)}
                  disabled={busyId === rowId(r)}
                >
                  <Icon name="Trash2" size={13} />
                  {t('Delete')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      empty={
        <EmptyState
          icon="Send"
          title={t(
            (requests.data ?? []).some((r) => r.direction === 'outgoing')
              ? 'No requests match the search'
              : 'No requests sent yet',
          )}
          description={t('Send a part request and the network’s replies will arrive under Quotations.')}
        />
      }
    />
  )

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The shell's app bar is the top of the viewport on a phone, so this screen
   * draws its title block and nothing else above it. The one primary action
   * moves out of the header to the foot of the content, where a thumb
   * reaches it, and the requests are the card list rather than a table. */
  if (isMobile) {
    return (
      <PhoneBoard
        title="My Requests"
        subtitle="Quotation requests you have sent to the network"
      >
        {mayCreate ? null : (
          <ReadOnlyNotice message={t('You may view network requests but not send one.')} />
        )}

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Part name or request code')}
            aria-label={t('Search requests')}
            inputSize="sm"
          />
        </label>

        {requestsTable}

        {mayCreate ? (
          <MobileActionBar
            primary={
              <Button
                size="lg"
                className="w-full"
                onClick={() => navigate('/parts-network/send-request')}
              >
                <Icon name="Plus" size={18} />
                {t('Send Request')}
              </Button>
            }
          />
        ) : null}
      </PhoneBoard>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Send"
        title={t('My Requests')}
        subtitle={t('Quotation requests you have sent to the network')}
        actions={
          mayCreate ? (
            <Button size="md" onClick={() => navigate('/parts-network/send-request')}>
              <Icon name="Plus" size={16} />
              {t('Send Request')}
            </Button>
          ) : null
        }
      />

      {mayCreate ? null : <ReadOnlyNotice message={t('You may view network requests but not send one.')} />}

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Part name or request code')}
          aria-label={t('Search requests')}
          inputSize="sm"
        />
      </label>

      {requestsTable}
    </>
  )
}

// ── Send a request ──────────────────────────────────────────────────────────
/* Ported to the workshop-flow PartsRequest board in its own file; re-exported
 * here so every existing import of it from this module keeps working. */
export { PartsNetworkSendRequest } from './send-request'

// ── Incoming requests ───────────────────────────────────────────────────────
export function PartsNetworkIncoming() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const requests = useCollection('partsNetworkRequests')
  const members = useCollection('partsNetworkMembers')
  const [quoting, setQuoting] = useState<NetworkRequest | null>(null)

  const mayQuote = can('network', 'c')

  /* The Incoming view is a filtered read over the one requests collection, not a
   * table of its own: `direction` already carries the only fact that
   * distinguishes them, so a second table would duplicate rather than add. */
  const rows = useMemo(
    () => (requests.data ?? []).filter((r) => r.direction === 'incoming'),
    [requests.data],
  )

  const columns: Column<NetworkRequest>[] = [
    { header: 'Request', cell: (r) => <span dir="ltr">{r.code}</span> },
    { header: 'From', cell: (r) => r.memberName ?? t('Unknown member') },
    { header: 'Part', cell: (r) => <PartSummary request={r} /> },
    { header: 'Qty', cell: (r) => r.qty },
    { header: 'Urgency', cell: (r) => <NetworkBadge dictionary="urgency" value={r.urgency} /> },
    { header: 'Status', cell: (r) => <NetworkBadge dictionary="requestStatus" value={r.status} /> },
    { header: 'Needed By', cell: (r) => r.neededBy ?? '—' },
    ...(mayQuote
      ? [
          {
            header: 'Actions',
            cell: (r: NetworkRequest) =>
              r.status === 'open' || r.status === 'quoted' ? (
                <Button size="sm" variant="subtle" onClick={() => setQuoting(r)}>
                  <Icon name="FileText" size={13} />
                  {t('Submit Quotation')}
                </Button>
              ) : null,
          },
        ]
      : []),
  ]

  if (requests.isError) {
    return <ErrorState description={requests.error?.message} onRetry={() => void requests.refetch()} />
  }

  /* The same table on both layouts: below 860px ~DataTable~ renders the card
   * list the ~mobileCard~ describes instead of the columns. */
  const incomingTable = (
    <DataTable
      caption="Incoming network requests"
      columns={columns}
      rows={rows}
      rowKey={(r) => rowId(r) ?? r.code}
      loading={requests.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader
            title={r.partName}
            trailing={<NetworkBadge dictionary="requestStatus" value={r.status} />}
          />
          <MobileCardRow label={t('From')}>{r.memberName ?? t('Unknown member')}</MobileCardRow>
          <MobileCardRow label={t('Quantity')}>{r.qty}</MobileCardRow>
          {r.lineCount > 1 ? <MobileCardRow label={t('Part lines')}>{r.lineCount}</MobileCardRow> : null}
        </>
      )}
      empty={
        <EmptyState
          icon="Inbox"
          title={t('No incoming requests')}
          description={t('Requests other network members send you appear here.')}
        />
      }
    />
  )

  const quotationModal = quoting ? (
    <QuotationFormModal
      open
      onClose={() => setQuoting(null)}
      request={quoting}
      members={members.data ?? []}
    />
  ) : null

  /* ── the phone composition ───────────────────────────────────────────────
   *
   * The shell's app bar is the top of the viewport on a phone, so this screen
   * draws its title block and nothing else above it; the requests are the
   * card list rather than a table. */
  if (isMobile) {
    return (
      <>
        <PhoneBoard
          title="Incoming Requests"
          subtitle="Quotation requests other garages have sent you"
        >
          {mayQuote ? null : (
            <ReadOnlyNotice message={t('You may view incoming requests but not quote on them.')} />
          )}

          {incomingTable}
        </PhoneBoard>
        {quotationModal}
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Inbox"
        title={t('Incoming Requests')}
        subtitle={t('Quotation requests other garages have sent you')}
      />

      {mayQuote ? null : (
        <ReadOnlyNotice message={t('You may view incoming requests but not quote on them.')} />
      )}

      {incomingTable}

      {quotationModal}
    </>
  )
}

/** A request's part, as its header summary names it — line 1 — with «+2 more»
 *  when it carries more part lines. `Qty` beside it is the header's total
 *  across every line. */
function PartSummary({ request, className }: { request: NetworkRequest; className?: string }) {
  const { t } = usePreferences()
  return (
    <span className={className}>
      {request.partName}
      {request.lineCount > 1 ? (
        <span className="ms-1.5 text-[12px] font-normal text-muted">
          {t('+%n more').replace('%n', String(request.lineCount - 1))}
        </span>
      ) : null}
    </span>
  )
}
