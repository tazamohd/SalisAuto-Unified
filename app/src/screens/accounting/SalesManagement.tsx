import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileFilterDrawer, MobilePageHeader, MobileTotals } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { Money, formatSar } from '@/components/ui/Money'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column, EmptyState } from '@/components/ui/DataTable'
import { ErrorState, Loading } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { invoiceStanding, invoiceStatusLabel } from '@/screens/finance/invoice-status'
import { can } from '@/data/rbac'
import {
  MobileCardHeader,
  MobileCardRow,
} from '@/components/shell/MobileShell'
import { useCollection, type RowOf } from '@/data/useCollection'
import { RepositoryError, salesTargetsApi, type SalesTargetRow } from '@/data/repository'
import { fromHalalas, invoiceMoney, typedHalalas } from '@/screens/finance/money'
import { AmountError, isUnreadableAmount } from '@/screens/finance/AmountError'
import { useInvoicesSummary } from './useFinanceReports'
import { useSalesTargets } from './useFinanceStatements'

/** Sales Management — invoices read live from `invoices`, with period totals
 *  from `GET /invoices/summary`, and the organization's sales targets from
 *  `GET /sales-targets` (V5-10).
 *
 *  A target is authored (a revenue goal for a period); the achievement beside
 *  it is derived by the server from the invoices raised over the same period —
 *  never stored, never summed on the client — so the two cannot drift, the
 *  same plan-vs-actual discipline as Budget Management. A branch-scoped user's
 *  achievement is its own branch's sales under RLS, which the list reports.
 *
 *  Two invoice columns from the old mock stay dropped as having no honest
 *  source: "Items" (an invoice's line count is reachable only one invoice at a
 *  time) and "Payment Method" (one invoice can have several payments). Every
 *  KPI total is `useInvoicesSummary()`'s own figure, never a sum of the rows
 *  this screen happens to hold. */

type InvoiceApiRow = RowOf<'invoices'> & {
  customerName?: string
  status?: string
  code?: string
  issuedAt?: string
}

interface SaleRow {
  invoiceNumber: string
  customer: string
  date: string
  amountHalalas: number
  status: string
}

const STATUS_PALETTE: Record<string, readonly [string, string]> = {
  paid: ['var(--tint-blue)', 'var(--salis-blue)'],
  issued: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  overdue: ['var(--tint-orange)', 'var(--salis-orange-ink)'],
  draft: ['var(--tint-neutral)', 'var(--text-muted)'],
  void: ['var(--tint-neutral)', 'var(--text-muted)'],
  cancelled: ['var(--tint-neutral)', 'var(--text-muted)'],
}

export function SalesManagement() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { role } = useSession()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const { data: invoices = [], isLoading, isError, error, refetch } = useCollection('invoices')
  const summary = useInvoicesSummary({})

  const rows: readonly SaleRow[] = useMemo(
    () =>
      (invoices as readonly InvoiceApiRow[]).map((r) => ({
        invoiceNumber: r.code ?? r.id,
        customer: r.customerName ?? r.cust ?? '',
        date: r.issuedAt ? r.issuedAt.slice(0, 10) : '',
        amountHalalas: invoiceMoney(r).totalHalalas,
        /* One word per row, so a late invoice reads and filters as overdue. */
        status: invoiceStanding({ ...r, status: r.status ?? '' }).status,
      })),
    [invoices],
  )

  const statuses = useMemo(() => ['All', ...new Set(rows.map((r) => r.status).filter(Boolean))], [rows])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows
      .filter((s) => statusFilter === 'All' || s.status === statusFilter)
      .filter((s) => !needle || s.invoiceNumber.toLowerCase().includes(needle) || s.customer.toLowerCase().includes(needle))
  }, [rows, query, statusFilter])

  const s = summary.data
  const paid = s?.byStatus.find((b) => b.status === 'paid')
  const outstanding = s ? s.invoicedHalalas - (paid?.invoicedHalalas ?? 0) : undefined

  const stats: Stat[] = [
    { label: 'Total Sales', value: s ? formatSar(fromHalalas(s.invoicedHalalas)) : '—', caption: 'All invoices', highlight: true },
    { label: 'Paid', value: paid ? formatSar(fromHalalas(paid.invoicedHalalas)) : '—', caption: 'Collected', tone: 'info' },
    { label: 'Outstanding', value: outstanding !== undefined ? formatSar(fromHalalas(outstanding)) : '—', caption: 'Not yet paid', tone: 'warning' },
    { label: 'Invoices', value: s ? String(s.count) : '—', caption: 'This period' },
  ]

  const columns: Column<SaleRow>[] = [
    { header: 'Invoice', cell: (row) => row.invoiceNumber, code: true },
    { header: 'Customer', cell: (row) => row.customer },
    { header: 'Date', cell: (row) => <span dir="ltr" className="text-muted">{t(row.date)}</span> },
    { header: 'Amount', cell: (row) => <Money sar={fromHalalas(row.amountHalalas)} className="font-semibold" />, className: 'text-end' },
    { header: 'Status', cell: (row) => {
      const [bg, fg] = STATUS_PALETTE[row.status] ?? STATUS_PALETTE.draft
      return <Badge background={bg} color={fg}>{t(invoiceStatusLabel(row.status))}</Badge>
    } },
  ]

  /* Search and status: inline on desktop, the body of the header's filter
   * drawer on a phone, so the invoice cards start at the top of the
   * scroll instead of below two stacked control labels. */
  const controls = (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Search')}</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('Invoice or customer')}
          aria-label={t('Search sales')}
          inputSize="sm"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">{t('Status')}</span>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label={t('Filter by status')}
          size="md"
        >
          {statuses.map((st) => (
            <option key={st} value={st}>
              {st === 'All' ? t('All Statuses') : t(invoiceStatusLabel(st))}
            </option>
          ))}
        </Select>
      </label>
    </div>
  )

  if (isLoading) return <Loading label={t('Loading sales…')} />
  if (isError) return <ErrorState description={error?.message} onRetry={() => void refetch()} />

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {isMobile ? (
        <MobilePageHeader
          icon="ShoppingCart"
          title="Sales Management"
          subtitle={t('Sales invoices, payment tracking and revenue targets')}
          actions={<MobileFilterDrawer label="Filters">{controls}</MobileFilterDrawer>}
        />
      ) : (
        <FeatureHeader
          icon="ShoppingCart"
          title={t('Sales Management')}
          subtitle={t('Sales invoices, payment tracking and revenue targets')}
        />
      )}
      {isMobile ? (
        <MobileTotals
          label="Totals"
          items={stats.map((stat) => ({ label: stat.label, value: stat.value, attention: stat.tone === 'warning' }))}
        />
      ) : (
        <StatRow stats={stats} />
      )}

      <SalesTargetsSection role={role} />

      <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Invoices')}</h2>
      {isMobile ? null : controls}

      <DataTable
        caption="Sales invoices"
        columns={columns}
        rows={filtered as SaleRow[]}
        rowKey={(row) => row.invoiceNumber}
        mobileCard={(row) => {
          const [bg, fg] = STATUS_PALETTE[row.status] ?? STATUS_PALETTE.draft
          return (
            <>
              <MobileCardHeader title={row.invoiceNumber} code trailing={<Badge background={bg} color={fg}>{t(invoiceStatusLabel(row.status))}</Badge>} />
              <MobileCardRow label={t('Customer')}>{row.customer}</MobileCardRow>
              <MobileCardRow label={t('Amount')}><Money sar={fromHalalas(row.amountHalalas)} className="font-semibold text-heading" /></MobileCardRow>
            </>
          )
        }}
        empty={<EmptyState icon="ShoppingCart" title={t('No sales match the filter')} />}
      />
    </div>
  )
}

/** The sales-targets panel: the organization's goals with their server-derived
 *  achievement. Read-only when the build has no API; writable under the
 *  `invoices` grant the whole screen is shown under. */
function SalesTargetsSection({ role }: { role: string }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const report = useSalesTargets()
  const [creating, setCreating] = useState(false)
  const [removing, setRemoving] = useState<SalesTargetRow | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const mayCreate = can('invoices', 'c', role)
  const mayDelete = can('invoices', 'd', role)
  const data = report.data

  const attainment = (row: SalesTargetRow) =>
    row.targetHalalas > 0 ? `${Math.round((row.achievementHalalas / row.targetHalalas) * 100)}%` : '—'

  async function remove(row: SalesTargetRow) {
    setBusy(row.id)
    try {
      await salesTargetsApi!.remove(row.id)
      await client.invalidateQueries({ queryKey: ['sales-targets'] })
      toast.show({ title: t('Target deleted'), description: row.code })
    } catch (cause) {
      toast.show({
        title: t('The target was not removed'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(null)
      setRemoving(null)
    }
  }

  const columns: Column<SalesTargetRow>[] = [
    { header: 'Code', cell: (r) => r.code, code: true },
    { header: 'Period', cell: (r) => `${r.periodStart} → ${r.periodEnd}`, code: true },
    { header: 'Target', cell: (r) => <Money sar={fromHalalas(r.targetHalalas)} className="font-semibold" />, className: 'text-end' },
    { header: 'Achieved', cell: (r) => <Money sar={fromHalalas(r.achievementHalalas)} />, className: 'text-end' },
    { header: 'Attainment', cell: (r) => <span className="tabular-nums">{t(attainment(r))}</span>, className: 'text-end' },
    ...(mayDelete
      ? [{
          header: 'Actions',
          className: 'text-end',
          cell: (r: SalesTargetRow) => (
            <Button size="sm" variant="subtle" disabled={busy === r.id} onClick={() => setRemoving(r)}>
              {t('Delete')}
            </Button>
          ),
        } as Column<SalesTargetRow>]
      : []),
  ]

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-[15px] font-semibold text-heading">{t('Sales Targets')}</h2>
        {salesTargetsApi && mayCreate ? (
          <Button size="md" onClick={() => setCreating(true)}>
            <Icon name="Plus" size={15} />
            {t('New Target')}
          </Button>
        ) : null}
      </div>

      {salesTargetsApi === null ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Sales targets are stored by the server. This build has no API configured, so none is shown and none can be recorded.')}
        </p>
      ) : report.isError ? (
        <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} />
      ) : (
        <>
          <DataTable
            caption="Sales targets"
            columns={columns}
            rows={data?.rows ?? []}
            rowKey={(r) => r.id}
            empty={<EmptyState icon="Target" title={t('No sales target set for any period yet.')} />}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={`${r.code} · ${r.periodStart} → ${r.periodEnd}`} code />
                <MobileCardRow label={t('Target')}><Money sar={fromHalalas(r.targetHalalas)} className="font-semibold text-heading" /></MobileCardRow>
                <MobileCardRow label={t('Achieved')}><Money sar={fromHalalas(r.achievementHalalas)} /></MobileCardRow>
                <MobileCardRow label={t('Attainment')}>{t(attainment(r))}</MobileCardRow>
                {mayDelete ? (
                  <Button size="sm" variant="subtle" disabled={busy === r.id} onClick={() => setRemoving(r)}>
                    {t('Delete')}
                  </Button>
                ) : null}
              </>
            )}
          />
          <p className="m-0 text-[12.5px] text-muted">
            {t('The achievement is the invoiced sales over the target’s own period, derived by the server from invoices, excluding drafts and cancelled or rejected documents.')}
            {data && data.achievementScope === 'branch'
              ? ` ${t('Your access covers one branch, so the achievement beside each target is your branch’s invoices.')}`
              : ''}
          </p>
        </>
      )}

      {creating ? <NewTargetModal onClose={() => setCreating(false)} /> : null}
      {removing ? (
        <Modal
          open
          onClose={() => setRemoving(null)}
          variant="lifecycle"
          icon="Trash2"
          title={`${t('Delete sales target')} · ${removing.code}`}
          dismissible={busy === null}
          footer={
            <>
              <Button variant="subtle" size="lg" onClick={() => setRemoving(null)} disabled={busy !== null}>
                {t('Cancel')}
              </Button>
              <Button size="lg" disabled={busy !== null} onClick={() => void remove(removing)}>
                {t('Delete')}
              </Button>
            </>
          }
        >
          <p className="m-0 text-[13px] text-muted">
            {t('Remove this sales target? Its achievement is only a live view of invoices, so nothing else changes.')}
          </p>
        </Modal>
      ) : null}
    </section>
  )
}

function NewTargetModal({ onClose }: { onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const targetHalalas = typedHalalas(amount)
  const valid =
    periodStart !== '' && periodEnd !== '' && periodStart <= periodEnd && targetHalalas !== null && targetHalalas > 0

  async function save() {
    if (!valid || targetHalalas === null) return
    setSaving(true)
    setError(null)
    try {
      const row = await salesTargetsApi!.create({
        periodStart,
        periodEnd,
        targetHalalas,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })
      await client.invalidateQueries({ queryKey: ['sales-targets'] })
      toast.show({ title: t('Target recorded'), description: row.code })
      onClose()
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      variant="crud"
      icon="Target"
      title={t('New Target')}
      dismissible={!saving}
      footer={
        <>
          <Button variant="subtle" size="lg" onClick={onClose} disabled={saving}>
            {t('Cancel')}
          </Button>
          <Button size="lg" onClick={() => void save()} disabled={!valid || saving}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1" htmlFor="target-start">
            <span className="text-[12px] font-medium text-muted">{t('Period start')}</span>
            <Input id="target-start" type="date" inputSize="md" dir="ltr" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1" htmlFor="target-end">
            <span className="text-[12px] font-medium text-muted">{t('Period end')}</span>
            <Input id="target-end" type="date" inputSize="md" dir="ltr" value={periodEnd} min={periodStart || undefined} onChange={(e) => setPeriodEnd(e.target.value)} />
          </label>
        </div>
        <label className="flex flex-col gap-1" htmlFor="target-amount">
          <span className="text-[12px] font-medium text-muted">{t('Target (SAR)')}</span>
          <Input
            id="target-amount"
            inputSize="md"
            inputMode="decimal"
            dir="ltr"
            value={amount}
            aria-describedby={isUnreadableAmount(amount) ? 'target-amount-error' : undefined}
            invalid={amount !== '' && (targetHalalas === null || targetHalalas <= 0)}
            onChange={(e) => setAmount(e.target.value)}
          />
          <AmountError id="target-amount-error" text={amount} />
        </label>
        <label className="flex flex-col gap-1" htmlFor="target-notes">
          <span className="text-[12px] font-medium text-muted">{t('Notes')}</span>
          <Input id="target-notes" inputSize="md" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        {error ? (
          <p role="alert" className="m-0 text-[12.5px] text-salis-orange">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
