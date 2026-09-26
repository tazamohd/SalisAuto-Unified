import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, queryKeys } from '@/data/useCollection'
import {
  RepositoryError,
  oemSubscriptionsApi,
  type OemSubscriptionSummary,
  type OemSubscriptionTerms,
  type OemToolRow,
} from '@/data/repository'
import { EndpointLabel, OpsNote, sarFromHalalas } from '../workshop/ops-notes'

/** OEM Software Subscriptions (BLK-013). Was a zero-stat page with "Annual
 *  Cost SAR 0.00" and "Seats In Use 0".
 *
 *  Not a new list: the tools are `oemTools`, the same rows OEM Integrations
 *  shows. `drizzle/0042` gave each tool its subscription terms — seats, seats
 *  in use, annual cost in halalas, a subscription status — and its existing
 *  expiry date is the renewal date, so the two screens show one date, not two.
 *  The totals come from `GET /integrations/oem-subscriptions/summary`.
 *
 *  **A term nobody recorded is shown as not recorded.** The seeded tools carry
 *  none, and the summary sums only the tools that do, saying how many that is;
 *  a zero here would read as "free" or "no seats". Connection status stays OEM
 *  Integrations' — this screen neither shows it as a subscription fact nor
 *  changes it. */

const STATUS_LABEL: Record<NonNullable<OemToolRow['subscriptionStatus']>, string> = {
  active: 'Active',
  trial: 'Trial',
  expired: 'Expired',
  cancelled: 'Cancelled',
}

const SUMMARY_KEY = ['oem-subscriptions', 'summary'] as const

function TermsEditor({ tool, onSaved }: { tool: OemToolRow; onSaved: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const [seats, setSeats] = useState(tool.seats == null ? '' : String(tool.seats))
  const [inUse, setInUse] = useState(tool.seatsInUse == null ? '' : String(tool.seatsInUse))
  const [cost, setCost] = useState(tool.annualCostHalalas == null ? '' : String(tool.annualCostHalalas / 100))
  const [status, setStatus] = useState(tool.subscriptionStatus ?? '')
  const [renews, setRenews] = useState(tool.renewsOn ?? '')
  const [saving, setSaving] = useState(false)

  const int = (v: string) => (v.trim() === '' ? null : Number(v))
  const costValue = cost.trim() === '' ? null : Number(cost)
  const valid =
    [int(seats), int(inUse)].every((n) => n === null || (Number.isInteger(n) && n >= 0)) &&
    (costValue === null || (Number.isFinite(costValue) && costValue >= 0))

  const save = async () => {
    if (!oemSubscriptionsApi || !tool._id || !valid) return
    setSaving(true)
    const terms: OemSubscriptionTerms = {
      seats: int(seats),
      seatsInUse: int(inUse),
      annualCostHalalas: costValue === null ? null : Math.round(costValue * 100),
      subscriptionStatus: (status || null) as OemSubscriptionTerms['subscriptionStatus'],
      renewsOn: renews || null,
    }
    try {
      await oemSubscriptionsApi.update(tool._id, terms)
      toast.show({ title: t('Subscription terms saved') })
      onSaved()
    } catch (cause) {
      toast.show({
        title: t('Could not save the terms'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[13px] font-semibold text-heading">
        {tool.brand} · {tool.tool}
      </p>
      <div className="grid gap-3 sm:grid-cols-5">
        <Input value={seats} onChange={(e) => setSeats(e.target.value)} placeholder={t('Seats')} aria-label={t('Seats')} inputMode="numeric" dir="ltr" />
        <Input value={inUse} onChange={(e) => setInUse(e.target.value)} placeholder={t('Seats in use')} aria-label={t('Seats in use')} inputMode="numeric" dir="ltr" />
        <Input value={cost} onChange={(e) => setCost(e.target.value)} placeholder={t('Annual cost in SAR')} aria-label={t('Annual cost in SAR')} inputMode="decimal" dir="ltr" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('Subscription status')}>
          <option value="">{t('Not recorded')}</option>
          {(Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]).map((key) => (
            <option key={key} value={key}>
              {t(STATUS_LABEL[key])}
            </option>
          ))}
        </Select>
        <Input type="date" value={renews} onChange={(e) => setRenews(e.target.value)} aria-label={t('Renewal date')} dir="ltr" />
      </div>
      {!valid ? <p className="m-0 text-[12px] text-salis-orange">{t('Seats are whole numbers and the cost is a positive amount.')}</p> : null}
      <div>
        <Button size="sm" disabled={!valid || saving} onClick={() => void save()}>
          <Icon name="Save" size={15} />
          {t('Save terms')}
        </Button>
      </div>
    </Card>
  )
}

export function OemSoftwareSubscriptions() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const canEdit = oemSubscriptionsApi !== null && can('settings', 'e')
  const canAdd = oemSubscriptionsApi !== null && can('settings', 'c')

  const tools = useCollection('oemTools')
  const summary = useQuery<OemSubscriptionSummary>({
    queryKey: SUMMARY_KEY,
    queryFn: () => oemSubscriptionsApi!.summary(),
    enabled: oemSubscriptionsApi !== null,
  })

  const [editing, setEditing] = useState<string | null>(null)
  const [brand, setBrand] = useState('')
  const [product, setProduct] = useState('')

  const refresh = () => {
    void client.invalidateQueries({ queryKey: SUMMARY_KEY })
    void client.invalidateQueries({ queryKey: queryKeys.all('oemTools') })
  }

  const add = async () => {
    if (!oemSubscriptionsApi || !brand.trim() || !product.trim()) return
    try {
      await oemSubscriptionsApi.create({ brand: brand.trim(), tool: product.trim() })
      setBrand('')
      setProduct('')
      toast.show({ title: t('Tool added') })
      refresh()
    } catch (cause) {
      toast.show({
        title: t('Could not add the tool'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const notRecorded = <span className="text-muted">{t('Not recorded')}</span>

  const columns: Column<OemToolRow>[] = [
    { header: 'Manufacturer', cell: (r) => <span className="font-semibold text-heading">{r.brand}</span> },
    { header: 'Product', cell: (r) => r.tool },
    {
      header: 'Seats',
      cell: (r) => (r.seats == null ? notRecorded : <span dir="ltr">{r.seatsInUse == null ? '—' : r.seatsInUse} / {r.seats}</span>),
    },
    { header: 'Annual cost', cell: (r) => (r.annualCostHalalas == null ? notRecorded : sarFromHalalas(r.annualCostHalalas)), code: true },
    { header: 'Renews', cell: (r) => r.renewsOn ?? notRecorded, code: true },
    {
      header: 'Status',
      cell: (r) =>
        r.subscriptionStatus ? (
          <Badge
            background={r.subscriptionStatus === 'active' || r.subscriptionStatus === 'trial' ? 'var(--tint-blue)' : 'var(--tint-orange)'}
            color={r.subscriptionStatus === 'active' || r.subscriptionStatus === 'trial' ? 'var(--salis-blue)' : 'var(--salis-orange)'}
          >
            {t(STATUS_LABEL[r.subscriptionStatus])}
          </Badge>
        ) : (
          notRecorded
        ),
    },
    ...(canEdit
      ? [
          {
            header: 'Terms',
            cell: (r: OemToolRow) => (
              <Button size="sm" variant="subtle" onClick={() => setEditing(editing === r._id ? null : r._id ?? null)}>
                {t(editing === r._id ? 'Close' : 'Edit')}
              </Button>
            ),
          },
        ]
      : []),
  ]

  const s = summary.data
  const kpis = s
    ? [
        { label: t('Active Subscriptions'), value: String(s.active), icon: 'KeyRound' },
        { label: t('Expiring Soon'), value: String(s.expiringSoon), icon: 'CalendarClock' },
        {
          label: t('Seats In Use'),
          value: s.seats === null ? t('Not recorded') : `${s.seatsInUse ?? '—'} / ${s.seats}`,
          icon: 'Users',
        },
        {
          label: t('Annual Cost'),
          value: s.annualCostHalalas === null ? t('Not recorded') : sarFromHalalas(s.annualCostHalalas),
          icon: 'Wallet',
        },
      ]
    : []

  const rows = tools.data ?? []
  const editingTool = rows.find((r) => r._id === editing)

  const table = tools.isError ? (
    <Card className="p-6">
      <ErrorState description={tools.error?.message} onRetry={() => void tools.refetch()} />
    </Card>
  ) : tools.isLoading ? (
    <Loading />
  ) : rows.length === 0 ? (
    <Card className="p-4">
      <EmptyState icon="KeyRound" title={t('No OEM subscriptions recorded')} description={t('Diagnostic tools appear here once they are added.')} />
    </Card>
  ) : (
    <DataTable
      caption="Licences"
      columns={columns}
      rows={rows}
      rowKey={(r, i) => r._id ?? `${r.brand}-${i}`}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.brand} />
          <MobileCardRow label={t('Product')} value={r.tool} />
          <MobileCardRow label={t('Annual cost')} value={r.annualCostHalalas == null ? t('Not recorded') : sarFromHalalas(r.annualCostHalalas)} />
          <MobileCardRow label={t('Renews')} value={r.renewsOn ?? t('Not recorded')} />
          {canEdit ? (
            <Button size="sm" variant="subtle" onClick={() => setEditing(editing === r._id ? null : r._id ?? null)}>
              {t(editing === r._id ? 'Close' : 'Edit')}
            </Button>
          ) : null}
        </>
      )}
    />
  )

  const body = (
    <>
      {oemSubscriptionsApi === null ? (
        <OpsNote title="Subscription totals are computed by the server" icon="KeyRound">
          {t('Seat, cost and renewal totals cover every tool, and editing terms needs the API this build does not have:')}{' '}
          <EndpointLabel path="GET /integrations/oem-subscriptions/summary" />
        </OpsNote>
      ) : null}
      {summary.isError ? (
        <Card className="p-6">
          <ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} />
        </Card>
      ) : null}
      {kpis.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" />
          ))}
        </div>
      ) : null}
      {s ? (
        <p className="m-0 text-[12.5px] text-muted">
          {t('Totals count only the tools that record each figure:')} {s.seatsRecorded} {t('record seats')}, {s.annualCostRecorded}{' '}
          {t('record an active cost')}. {t('Expiring soon means renewing within')} {s.expiringWithinDays} {t('days')}.
        </p>
      ) : null}
      {canAdd ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t('Manufacturer')} aria-label={t('Manufacturer')} />
          <Input value={product} onChange={(e) => setProduct(e.target.value)} placeholder={t('Product')} aria-label={t('Product')} />
          <Button size="sm" disabled={!brand.trim() || !product.trim()} onClick={() => void add()}>
            <Icon name="Plus" size={15} />
            {t('Add tool')}
          </Button>
        </Card>
      ) : null}
      {table}
      {editingTool ? <TermsEditor key={editingTool._id} tool={editingTool} onSaved={refresh} /> : null}
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="KeyRound" title={t('OEM Software Subscriptions')} subtitle={t('Manufacturer diagnostic licences and renewal dates')} />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="KeyRound" title={t('OEM Software Subscriptions')} subtitle={t('Manufacturer diagnostic licences and renewal dates')} />
      {body}
    </div>
  )
}
