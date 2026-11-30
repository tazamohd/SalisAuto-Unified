import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { ListPageHeader } from '@/components/shell/ListPage'
import { Badge } from '@/components/ui/Badge'
import { Button, type ButtonSize } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { financeTotalsApi } from '@/data/repository'
import { queryKeys, useCollection, useUpdate, type RowOf } from '@/data/useCollection'
import {
  MobileCardHeader,
  MobileCardRow,
  MobilePageHeader,
} from '@/components/shell/MobileShell'
import { repositoryMessage, rowId } from '../registry/writes'
import { WarrantyFormModal } from './WarrantyFormModal'

/** Equipment warranties (BLK-004) — cover on the shop's own tools and fixed
 *  assets, never a customer's vehicle. Reads and writes `equipmentWarranties`
 *  (`GET/POST/PATCH/DELETE /equipment-warranties`), a flat generic collection
 *  with no bespoke router behind it, so create, edit, delete and the one
 *  lifecycle move — `active` to `claimed` — are all real against a live API.
 *
 *  The board's figures come from `GET /equipment-warranties/summary`, the
 *  status totals summed in SQL over the caller's whole scope. They are never
 *  counted off `warranties`: that is one page of a paged API, so a tile would
 *  move with the page size, and the search box narrows what is on screen
 *  without the shop's warranties changing. */

type Warranty = RowOf<'equipmentWarranties'>

/** The four tiles, each answered by the summary route. */
type BoardCount = 'total' | 'active' | 'expiring' | 'claimed'

/** Cache key of the server summary. A claim invalidates it, so the board is
 *  re-read from the server rather than nudged by one on the client. */
const SUMMARY_KEY = ['warranties-summary'] as const

const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  active: ['var(--tint-blue)', 'var(--salis-blue)'],
  expired: ['var(--tint-neutral)', 'var(--text-muted)'],
  claimed: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
}

const STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  expired: 'Expired',
  claimed: 'Claimed',
}

const COVERAGE_PALETTE: Record<string, readonly [string, string]> = {
  full: ['var(--tint-blue)', 'var(--salis-blue)'],
  limited: ['var(--tint-navy)', 'var(--salis-navy)'],
  extended: ['var(--tint-bright)', 'var(--salis-bright-ink)'],
}

const COVERAGE_LABEL: Record<string, string> = {
  full: 'Full',
  limited: 'Limited',
  extended: 'Extended',
}

const EXPIRING_WINDOW_DAYS = 90

export function WarrantyManagement() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  const update = useUpdate('equipmentWarranties')
  const { data: warranties = [], isLoading, isError, error, refetch } = useCollection('equipmentWarranties')
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Warranty | null>(null)
  /** The claim in flight, with the row as it stood when it was filed. */
  const [claiming, setClaiming] = useState<{ id: string; row: Warranty } | null>(null)

  const mayWrite = can('accounting', 'e')
  const live = financeTotalsApi !== null

  const summary = useQuery({
    queryKey: SUMMARY_KEY,
    queryFn: () => financeTotalsApi!.warranties(),
    enabled: live,
  })

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return warranties
    return warranties.filter(
      (w) =>
        w.warrantyNumber.toLowerCase().includes(needle) ||
        w.itemName.toLowerCase().includes(needle) ||
        w.provider.toLowerCase().includes(needle),
    )
  }, [warranties, query])

  /** The claim in flight on this row, when it is this row's. */
  const claimOn = (w: Warranty) => (claiming !== null && claiming.id === rowId(w) ? claiming : null)

  /** The status a row is shown at. `useUpdate` applies the move to the cache
   *  at once; the badge holds the status the row had when its claim was filed
   *  until the server answers, so a claim the server refuses is never shown
   *  as made. */
  const statusOf = (w: Warranty): string => {
    const filed = claimOn(w)
    return filed ? filed.row.status : w.status
  }

  /** The rows in hand, counted the way the screen did before the summary
   *  route existed, at the status each one is shown at. Only a fixture build
   *  reads this: it has no server to sum for it. */
  const pageTotals = useMemo(() => {
    const now = new Date()
    const window = new Date(now.getTime() + EXPIRING_WINDOW_DAYS * 24 * 60 * 60 * 1000)
    let active = 0
    let expiring = 0
    let claimed = 0
    for (const w of warranties) {
      const status = statusOf(w)
      if (status === 'active') {
        active++
        const end = new Date(w.end)
        if (end >= now && end <= window) expiring++
      }
      if (status === 'claimed') claimed++
    }
    return { total: warranties.length, active, expiring, claimed }
  }, [warranties, claiming]) // `claiming` reaches this through `statusOf`.

  /** One figure per tile. Live, it is the server's whole-scope count, `…`
   *  until the summary arrives. */
  const count = (key: BoardCount): string | number =>
    live ? (summary.data ? summary.data[key] : '…') : pageTotals[key]

  const stats: Stat[] = [
    {
      label: 'Total Warranties',
      value: count('total'),
      caption: live ? 'records on the server' : 'All records',
      highlight: true,
    },
    { label: 'Active', value: count('active'), caption: 'Currently valid', tone: 'info' },
    { label: 'Expiring Soon', value: count('expiring'), caption: 'Within 90 days', tone: 'warning' },
    { label: 'Claimed', value: count('claimed'), caption: 'Warranty claims filed' },
  ]

  const handleClaim = async (warranty: Warranty) => {
    const id = rowId(warranty)
    if (!id) return
    setClaiming({ id, row: warranty })
    try {
      await update.mutateAsync({ id, patch: { status: 'claimed' } as Partial<Warranty> })
    } catch (cause) {
      // `useUpdate` has already put the row back to the status the server holds.
      toast.show({
        title: t('Could not update warranty'),
        description: repositoryMessage(cause, t, rtl) ?? String(cause),
        error: true,
      })
      return
    } finally {
      // Cleared only by the claim that set it: one filed on another row
      // meanwhile is still in flight.
      setClaiming((current) => (current?.id === id ? null : current))
    }
    toast.show({ title: t('Warranty marked as claimed'), description: t(warranty.itemName) })
    // The server is the authority on the row and on the board: read both back.
    await queryClient.invalidateQueries({ queryKey: queryKeys.all('equipmentWarranties') })
    await queryClient.invalidateQueries({ queryKey: SUMMARY_KEY })
  }

  // A finger needs the 44px size; a table row keeps the compact one.
  const actionSize: ButtonSize = isMobile ? 'md' : 'sm'

  /** Claim and Edit, one renderer for the table cell and the phone card so the
   *  two cannot drift on the grant or on when a claim is offered. A claim is
   *  offered only where the server would take it: `WARRANTY_STATUS_TRANSITIONS`
   *  moves `active` to `claimed` and lets nothing else reach it. */
  const actionsFor = (w: Warranty) => {
    if (!mayWrite) return null
    const busy = claimOn(w) !== null
    return (
      <div className="flex flex-wrap items-center gap-2">
        {busy || w.status === 'active' ? (
          <Button
            size={actionSize}
            variant="subtle"
            loading={busy}
            loadingLabel="Updating..."
            onClick={() => void handleClaim(w)}
          >
            <Icon name="ShieldAlert" size={13} />
            {t('Mark as Claimed')}
          </Button>
        ) : null}
        <Button size={actionSize} variant="subtle" onClick={() => setEditing(w)} disabled={busy}>
          <Icon name="Pencil" size={13} />
          {t('Edit')}
        </Button>
      </div>
    )
  }

  const columns: Column<Warranty>[] = [
    { header: 'Warranty ID', cell: (w) => w.warrantyNumber, code: true },
    { header: 'Item', cell: (w) => w.itemName },
    { header: 'Provider', cell: (w) => w.provider },
    { header: 'Start Date', cell: (w) => <span dir="ltr" className="text-muted">{w.start}</span> },
    { header: 'End Date', cell: (w) => <span dir="ltr" className="text-muted">{w.end}</span> },
    {
      header: 'Coverage',
      cell: (w) => {
        const [bg, fg] = COVERAGE_PALETTE[w.coverage] ?? COVERAGE_PALETTE.full
        return <Badge background={bg} color={fg}>{t(COVERAGE_LABEL[w.coverage] ?? w.coverage)}</Badge>
      },
    },
    {
      header: 'Status',
      cell: (w) => {
        const status = statusOf(w)
        const [bg, fg] = STATUS_PALETTE[status] ?? STATUS_PALETTE.active
        return <Badge background={bg} color={fg}>{t(STATUS_LABEL[status] ?? status)}</Badge>
      },
    },
    ...(mayWrite ? [{ header: 'Actions', cell: actionsFor }] : []),
  ]

  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  const board = live && summary.isError ? (
    <Card className="p-6">
      <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
    </Card>
  ) : (
    <StatRow stats={stats} />
  )

  /** A create, edit or delete changes the whole-scope figures too: the
   *  collection hooks refresh the rows, and this re-reads the board. */
  const refreshBoard = () => void queryClient.invalidateQueries({ queryKey: SUMMARY_KEY })

  /* Mounted only while open. A form takes its values when it mounts, so a
   * modal kept alive between openings would show an edit with blank fields
   * and a second "New Warranty" carrying the last one's values. */
  const modals = (
    <>
      {creating ? <WarrantyFormModal open onClose={() => setCreating(false)} onSaved={refreshBoard} /> : null}
      {editing ? (
        <WarrantyFormModal open onClose={() => setEditing(null)} existingRecord={editing} onSaved={refreshBoard} />
      ) : null}
    </>
  )

  const table = (
    <DataTable
      caption="Warranties"
      columns={columns}
      rows={filtered}
      rowKey={(w) => rowId(w) ?? w.warrantyNumber}
      loading={isLoading}
      mobileCard={(w) => {
        const status = statusOf(w)
        const [bg, fg] = STATUS_PALETTE[status] ?? STATUS_PALETTE.active
        const [covBg, covFg] = COVERAGE_PALETTE[w.coverage] ?? COVERAGE_PALETTE.full
        return (
          <>
            <MobileCardHeader title={w.warrantyNumber} code trailing={<Badge background={bg} color={fg}>{t(STATUS_LABEL[status] ?? status)}</Badge>} />
            <MobileCardRow>{w.itemName}</MobileCardRow>
            <MobileCardRow label={t('Coverage')}><Badge background={covBg} color={covFg}>{t(COVERAGE_LABEL[w.coverage] ?? w.coverage)}</Badge></MobileCardRow>
            {actionsFor(w)}
          </>
        )
      }}
      empty={<EmptyState icon="Shield" title={t('No warranties match the filter')} />}
    />
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Shield" title={t('Warranty Management')} subtitle={t('Track warranty coverage and expiration dates')} />
        {mayWrite ? (
          <Button size="md" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={16} />
            {t('New Warranty')}
          </Button>
        ) : null}
        {modals}
        {board}
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('ID, item or provider')}
          aria-label={t('Search warranties')}
          inputSize="sm"
        />
        {table}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <ListPageHeader
        title={t('Warranty Management')}
        subtitle={t('Track warranty coverage and expiration dates')}
        actions={
          mayWrite ? (
            <Button size="md" onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('New Warranty')}
            </Button>
          ) : null
        }
      />
      {modals}
      {board}

      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('ID, item or provider')}
          aria-label={t('Search warranties')}
          inputSize="sm"
        />
      </label>

      {table}
    </div>
  )
}
