import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type MaintenanceRow } from '@/data/repository'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { IsoDate, Pill, type Tone } from '@/screens/compliance/shared'
import { MethodNote, Num, PredictivePage, SettingsPanel } from './predictive-kit'

/** Predictive Maintenance (BLK-013 wave 2, pack AJ; feature-map 039).
 *  Rendered the kit's all-zero tiles and "projected from mileage and usage".
 *
 *  `GET /predictive/maintenance` takes each vehicle's recorded service dates
 *  — the days a job card (not cancelled) was opened for it, and the last
 *  service date its record carries — and projects the next one from the
 *  vehicle's own average recorded interval once it has enough intervals
 *  (D-206), otherwise from the organization's service interval (D-050, the
 *  one the customer portal's reminders already use). Nothing is projected from
 *  mileage: no odometer reading is recorded per service, and the screen says
 *  so rather than inventing a usage rate. */
const PAGE_SIZE = 50

const STATUS: Record<MaintenanceRow['status'], { label: string; tone: Tone }> = {
  overdue: { label: 'Overdue', tone: 'orange' },
  due_soon: { label: 'Due soon', tone: 'bright' },
  scheduled: { label: 'Scheduled', tone: 'blue' },
  no_projection: { label: 'No projection', tone: 'neutral' },
}

export function PredictiveMaintenance() {
  const { t } = usePreferences()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const maintenance = useQuery({
    queryKey: ['predictive', 'maintenance', query, page],
    queryFn: () => predictiveApi!.maintenance({ q: query || undefined, page, pageSize: PAGE_SIZE }),
    enabled: predictiveApi !== null,
  })

  const shell = (children: ReactNode) => (
    <PredictivePage icon="CalendarClock" title="Predictive Maintenance" subtitle="Next service projected from recorded service history">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return shell(<LiveOnlyNotice endpoint="predictive/maintenance" />)
  if (maintenance.isError) return shell(<ErrorState description={maintenance.error?.message} onRetry={() => void maintenance.refetch()} />)
  const data = maintenance.data

  const methodOf = (r: MaintenanceRow): ReactNode =>
    r.method === 'own_average' ? (
      <>
        {t('Own average of')} <Num>{r.recordedIntervals}</Num> {t('intervals')}: <Num>{r.intervalDays}</Num> {t('days')}
      </>
    ) : r.method === 'configured_interval' ? (
      <>
        {t('Configured interval')}: <Num>{r.intervalDays}</Num> {t('days')}
      </>
    ) : r.reason === 'no_service_recorded' ? (
      t('No service recorded')
    ) : (
      t('No interval configured')
    )

  const columns: Column<MaintenanceRow>[] = [
    { header: 'Vehicle', cell: (r) => r.makeModel },
    { header: 'Plate', cell: (r) => r.plate, code: true },
    { header: 'Last service', cell: (r) => <IsoDate value={r.lastServiceOn} /> },
    { header: 'Projection', cell: (r) => <span className="text-[12.5px]">{methodOf(r)}</span> },
    { header: 'Projected due', cell: (r) => <IsoDate value={r.dueOn} /> },
    { header: 'Status', cell: (r) => <Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill> },
    { header: 'Booked', cell: (r) => <IsoDate value={r.nextBooking} /> },
  ]

  return shell(
    <>
      <MethodNote>
        {t('Last recorded service plus an interval: the vehicle’s own average recorded interval when it has at least the configured number of intervals, otherwise the organization’s service interval. Recorded services are the days a job card (not cancelled) was opened for the vehicle and the last service date on its record. Mileage is not used: no odometer reading is recorded at each service.')}
      </MethodNote>

      {data ? (
        <SettingsPanel
          title="Maintenance parameters"
          refresh={['predictive', 'maintenance']}
          specs={[
            { setting: data.settings.interval, label: 'Service interval (days)', module: 'settings', kind: 'number', min: 1, max: 1095 },
            { setting: data.settings.minIntervals, label: 'Recorded intervals before a vehicle’s own average is used', module: 'vehicles', kind: 'number', min: 1, max: 50 },
            { setting: data.settings.dueSoon, label: 'Due-soon window (days)', module: 'vehicles', kind: 'number', min: 1, max: 365 },
          ]}
        />
      ) : null}

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
          <KpiCard label={t('Vehicles')} value={String(data.summary.vehicles)} icon="Car" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Projected')} value={String(data.summary.projected)} icon="CalendarClock" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Overdue')} value={String(data.summary.overdue)} icon="AlertCircle" bg="var(--tint-orange)" fg="var(--salis-orange)" />
          <KpiCard
            label={t('Due soon')}
            value={data.summary.dueSoon === null ? t('Not configured') : String(data.summary.dueSoon)}
            icon="Clock"
            bg="var(--tint-bright)"
            fg="var(--salis-blue-bright)"
          />
          <KpiCard label={t('Booked')} value={String(data.summary.booked)} icon="CalendarCheck" bg="var(--tint-neutral)" fg="var(--text-muted)" />
        </div>
      ) : null}

      <Input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setPage(1)
        }}
        placeholder={t('Search plate or vehicle...')}
        aria-label={t('Search plate or vehicle')}
        className="max-w-xs"
      />
      <DataTable
        caption="Projected services"
        columns={columns}
        rows={data?.rows ?? []}
        loading={maintenance.isLoading}
        rowKey={(r) => r._id}
        empty={<EmptyState icon="CalendarClock" title={t('No vehicles recorded yet')} />}
        pagination={data ? { page: data.page.page, pageSize: data.page.pageSize, total: data.page.total, onPageChange: setPage } : undefined}
        mobileCard={(r) => (
          <>
            <MobileCardHeader title={r.makeModel} trailing={<Pill tone={STATUS[r.status].tone}>{t(STATUS[r.status].label)}</Pill>} />
            <MobileCardRow label={t('Plate')}>{r.plate}</MobileCardRow>
            <MobileCardRow label={t('Projected due')}>
              <IsoDate value={r.dueOn} />
            </MobileCardRow>
            <MobileCardRow label={t('Projection')}>{methodOf(r)}</MobileCardRow>
          </>
        )}
      />
    </>,
  )
}
