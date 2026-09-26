import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LOANER_LOAN_TRANSITIONS, LOANER_VEHICLE_TRANSITIONS } from '@contract'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState } from '@/components/ui/States'
import { mobilityReports } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import type {
  LoanerAvailability,
  LoanerLoanRow,
  LoanerLoanStatus,
  LoanerStatusRow,
  LoanerVehicleRow,
  LoanerVehicleStatus,
} from '@/data/mobility-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { rowId } from '../registry/writes'
import { Fuel, IsoDate, Km, MOBILITY_REPORT, MobilityTotalsNote, Pill, StatusMoves, type Tone } from '../mobility/shared'
import { HandoverModal, LoanFormModal, LoanerFormModal } from './LoanerForms'

/** Loaner Vehicles (BLK-013 wave 2, pack AD).
 *
 *  Was an honest `GapCard`. It is now the workshop's courtesy-car register
 *  (`loanerVehicles`, `/loaners/vehicles`) and its loan agreements
 *  (`loanerLoans`, `/loaners/loans`), each loan tied to a customer and,
 *  usually, the job card their own car is on.
 *
 *  **Availability is derived, never stored.** Whether a loaner is available,
 *  reserved or on loan comes from its loans, computed by `GET
 *  /loaners/status` over every loaner; the database allows one active loan
 *  per loaner, so a car cannot be promised twice. A loan moves `reserved →
 *  out → returned` (or `cancelled` before it leaves) by the buttons below,
 *  which offer only the moves `LOANER_LOAN_TRANSITIONS` allows. Handing over
 *  and taking back each record what a person reads off the car — odometer and
 *  fuel — and the server stamps the time and who recorded it. "Overdue" is a
 *  loan still out past its own due-back date. */

const AVAILABILITY_TONE: Record<LoanerAvailability, Tone> = {
  available: 'blue',
  reserved: 'bright',
  on_loan: 'navy',
  out_of_service: 'orange',
  retired: 'neutral',
}
const AVAILABILITY_LABEL: Record<LoanerAvailability, string> = {
  available: 'Available',
  reserved: 'Reserved',
  on_loan: 'On Loan',
  out_of_service: 'Out of Service',
  retired: 'Retired',
}
const LOAN_TONE: Record<LoanerLoanStatus, Tone> = {
  reserved: 'bright',
  out: 'navy',
  returned: 'blue',
  cancelled: 'neutral',
}
const LOAN_LABEL: Record<LoanerLoanStatus, string> = {
  reserved: 'Reserved',
  out: 'Out',
  returned: 'Returned',
  cancelled: 'Cancelled',
}
const LOANER_MOVES: Partial<Record<LoanerVehicleStatus, string>> = {
  out_of_service: 'Take Out of Service',
  active: 'Return to Service',
  retired: 'Retire',
}
const LOAN_MOVES: Partial<Record<LoanerLoanStatus, string>> = { cancelled: 'Cancel Reservation' }

type FleetLine = LoanerVehicleRow & { derived?: LoanerStatusRow }

export function LoanerVehicles() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const fleet = useCollection('loanerVehicles', { pageSize: 200 })
  const loans = useCollection('loanerLoans', { pageSize: 200, sort: 'createdAt:desc' })
  const [query, setQuery] = useState('')
  const [addingLoaner, setAddingLoaner] = useState(false)
  const [editing, setEditing] = useState<LoanerVehicleRow | null>(null)
  const [reserving, setReserving] = useState(false)
  const [handover, setHandover] = useState<{ loan: LoanerLoanRow; mode: 'out' | 'returned' } | null>(null)

  const mayCreate = can('vehicles', 'c')
  const mayEdit = can('vehicles', 'e')
  const status = useQuery({
    queryKey: [MOBILITY_REPORT, 'loaners'],
    queryFn: () => mobilityReports!.loanerStatus(),
    enabled: mobilityReports !== null,
  })

  const lines: FleetLine[] = useMemo(() => {
    const byId = new Map((status.data?.rows ?? []).map((row) => [row.loanerVehicleId, row]))
    return (fleet.data ?? []).map((row) => ({ ...row, derived: byId.get(rowId(row) ?? '') }))
  }, [fleet.data, status.data])

  const needle = query.trim().toLowerCase()
  const filteredLoans = useMemo(() => {
    const rows = loans.data ?? []
    if (!needle) return rows
    return rows.filter((r) =>
      [r.code, r.loanerPlate, r.customerName, r.jobCardCode].some((v) => (v ?? '').toLowerCase().includes(needle)),
    )
  }, [loans.data, needle])

  const counts = status.data?.counts
  const stats: Stat[] | null = counts
    ? [
        { label: 'Fleet Size', value: counts.fleet, caption: 'Loaner vehicles', highlight: true },
        { label: 'On Loan', value: counts.onLoan, caption: `${counts.reserved} ${t('reserved')}`, tone: 'info' },
        { label: 'Available', value: counts.available, caption: 'Ready to issue' },
        { label: 'Overdue', value: counts.overdue, caption: 'Past return date', tone: 'warning' },
      ]
    : null

  const fleetColumns: Column<FleetLine>[] = [
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Vehicle', cell: (r) => r.makeModel },
    {
      header: 'Availability',
      cell: (r) => {
        const a = r.derived?.availability
        return a ? <Pill tone={AVAILABILITY_TONE[a]}>{t(AVAILABILITY_LABEL[a])}</Pill> : <span className="text-muted">—</span>
      },
    },
    { header: 'Issued To', cell: (r) => r.derived?.loan?.customerName ?? <span className="text-muted">—</span> },
    { header: 'Due Back', cell: (r) => <IsoDate value={r.derived?.loan?.dueBackOn} /> },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: FleetLine) => (
              <div className="flex flex-wrap items-center gap-2">
                <StatusMoves
                  collection="loanerVehicles"
                  row={r}
                  status={r.status}
                  table={LOANER_VEHICLE_TRANSITIONS}
                  labels={LOANER_MOVES}
                  rowLabel={r.plate}
                />
                {r.status !== 'retired' ? (
                  <Button size="sm" variant="subtle" onClick={() => setEditing(r)} aria-label={`${t('Edit')}: ${r.plate}`}>
                    <Icon name="Pencil" size={13} />
                    {t('Edit')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]
      : []),
  ]

  const loanColumns: Column<LoanerLoanRow>[] = [
    { header: 'Loan', cell: (r) => r.code, code: true },
    { header: 'Loaner', cell: (r) => r.loanerPlate, code: true },
    { header: 'Customer', cell: (r) => r.customerName },
    { header: 'Job Card', cell: (r) => r.jobCardCode ?? <span className="text-muted">—</span>, code: true },
    {
      header: 'Status',
      cell: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          <Pill tone={LOAN_TONE[r.status]}>{t(LOAN_LABEL[r.status])}</Pill>
          {r.overdue ? <Pill tone="orange">{t('Overdue')}</Pill> : null}
        </span>
      ),
    },
    { header: 'Due Back', cell: (r) => <IsoDate value={r.dueBackOn} /> },
    {
      header: 'Out',
      cell: (r) =>
        r.outAt ? (
          <span className="flex flex-col">
            <Km value={r.outOdometerKm} />
            <span className="text-[12px] text-muted">
              <Fuel eighths={r.outFuelEighths} /> · {r.outRecordedByName ?? '—'}
            </span>
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      header: 'Returned',
      cell: (r) =>
        r.returnedAt ? (
          <span className="flex flex-col">
            <Km value={r.returnOdometerKm} />
            <span className="text-[12px] text-muted">
              <Fuel eighths={r.returnFuelEighths} /> · {r.distanceKm != null ? `${r.distanceKm} ${t('km driven')}` : '—'}
            </span>
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    ...(mayEdit
      ? [
          {
            header: 'Actions',
            cell: (r: LoanerLoanRow) => (
              <div className="flex flex-wrap items-center gap-2">
                {r.status === 'reserved' ? (
                  <Button size="sm" variant="subtle" onClick={() => setHandover({ loan: r, mode: 'out' })} aria-label={`${t('Hand Over Loaner')}: ${r.code}`}>
                    <Icon name="KeyRound" size={13} />
                    {t('Hand Over')}
                  </Button>
                ) : null}
                {r.status === 'out' ? (
                  <Button size="sm" variant="subtle" onClick={() => setHandover({ loan: r, mode: 'returned' })} aria-label={`${t('Record Return')}: ${r.code}`}>
                    <Icon name="Undo2" size={13} />
                    {t('Record Return')}
                  </Button>
                ) : null}
                <StatusMoves
                  collection="loanerLoans"
                  row={r}
                  status={r.status}
                  table={LOANER_LOAN_TRANSITIONS}
                  labels={LOAN_MOVES}
                  rowLabel={r.code}
                  skip={['out', 'returned']}
                />
              </div>
            ),
          },
        ]
      : []),
  ]

  if (fleet.isError || loans.isError) {
    const error = fleet.error ?? loans.error
    return (
      <Card className="p-6">
        <ErrorState
          description={error?.message}
          onRetry={() => {
            void fleet.refetch()
            void loans.refetch()
          }}
        />
      </Card>
    )
  }

  const figures =
    mobilityReports === null ? (
      <MobilityTotalsNote endpoint="loaners/status" />
    ) : status.isError ? (
      <ErrorState description={status.error?.message} onRetry={() => void status.refetch()} />
    ) : stats ? (
      <StatRow stats={stats} />
    ) : null

  const fleetTable = (
    <DataTable
      caption="Loaner fleet"
      columns={fleetColumns}
      rows={lines}
      rowKey={(r, index) => rowId(r) ?? `${r.plate}-${index}`}
      loading={fleet.isLoading}
      mobileCard={(r) => {
        const a = r.derived?.availability
        return (
          <>
            <MobileCardHeader
              title={r.makeModel}
              trailing={a ? <Pill tone={AVAILABILITY_TONE[a]}>{t(AVAILABILITY_LABEL[a])}</Pill> : undefined}
            />
            <MobileCardRow label={t('Plate')} value={r.plate} />
            <MobileCardRow label={t('Issued To')} value={r.derived?.loan?.customerName ?? '—'} />
          </>
        )
      }}
      empty={<EmptyState icon="Car" title={t('No loaner vehicles')} description={t('Add a courtesy car to start issuing loaners.')} />}
    />
  )

  const loanTable = (
    <DataTable
      caption="Loan agreements"
      columns={loanColumns}
      rows={filteredLoans}
      rowKey={(r, index) => rowId(r) ?? `${r.code}-${index}`}
      loading={loans.isLoading}
      mobileCard={(r) => (
        <>
          <MobileCardHeader title={r.customerName} trailing={<Pill tone={LOAN_TONE[r.status]}>{t(LOAN_LABEL[r.status])}</Pill>} />
          <MobileCardRow label={t('Loaner')} value={r.loanerPlate} />
          <MobileCardRow label={t('Due Back')}>
            <IsoDate value={r.dueBackOn} />
          </MobileCardRow>
        </>
      )}
      empty={
        <EmptyState
          icon="KeyRound"
          title={t((loans.data ?? []).length === 0 ? 'No loans yet' : 'No loans match the search')}
          description={(loans.data ?? []).length === 0 ? t('Reserve a loaner for a customer whose car is in the workshop.') : undefined}
        />
      }
    />
  )

  const actions =
    mayCreate ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" variant="subtle" onClick={() => setAddingLoaner(true)}>
          <Icon name="Plus" size={16} />
          {t('Add Loaner')}
        </Button>
        <Button size="md" onClick={() => setReserving(true)}>
          <Icon name="KeyRound" size={16} />
          {t('Issue Loaner')}
        </Button>
      </div>
    ) : null

  const search = (
    <Input
      type="search"
      value={query}
      onChange={(e) => setQuery(e.target.value)}
      placeholder={t('Loan, plate, customer or job card')}
      aria-label={t('Search loans')}
      inputSize="sm"
    />
  )

  const modals = (
    <>
      {addingLoaner ? <LoanerFormModal open onClose={() => setAddingLoaner(false)} /> : null}
      {editing ? <LoanerFormModal open onClose={() => setEditing(null)} existingRecord={editing} /> : null}
      {reserving ? <LoanFormModal open onClose={() => setReserving(false)} /> : null}
      {handover ? <HandoverModal open onClose={() => setHandover(null)} loan={handover.loan} mode={handover.mode} /> : null}
    </>
  )

  const sectionTitle = (title: string) => <h2 className="m-0 font-display text-[16px] font-bold text-heading">{t(title)}</h2>

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Car" title={t('Loaner Vehicles')} subtitle={t('Courtesy cars issued while a customer vehicle is in the workshop')} />
        {actions}
        {modals}
        {figures}
        {sectionTitle('Loaner Register')}
        {fleetTable}
        {sectionTitle('Loan Agreements')}
        {search}
        {loanTable}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon="Car" title={t('Loaner Vehicles')} subtitle={t('Courtesy cars issued while a customer vehicle is in the workshop')} />
        {actions}
      </div>
      {modals}
      {figures}
      {sectionTitle('Loaner Register')}
      {fleetTable}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {sectionTitle('Loan Agreements')}
        <div className="w-full max-w-sm">{search}</div>
      </div>
      {loanTable}
    </div>
  )
}
