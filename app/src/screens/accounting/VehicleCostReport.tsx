import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { Money, formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useCollection } from '@/data/useCollection'
import {
  RepositoryError,
  vehicleCostsApi,
  type VehicleCostFleetRow,
  type VehicleCostGroupBy,
  type VehicleCostQuery,
  type VehicleCostVehicleRow,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas } from '@/screens/finance/money'
import { downloadCsv } from './reporting'
import { DateRangeFilter, ExportPrintActions, ReportGap, ServerTotalsNote } from './ReportControls'

type CostRow = VehicleCostVehicleRow | VehicleCostFleetRow

const isVehicleRow = (row: CostRow): row is VehicleCostVehicleRow => 'plate' in row

/** Vehicle Cost Report (MM-05) — what each vehicle, or each fleet, has cost to
 *  keep on the road: the workshop invoices raised against it (parts, labour,
 *  fees, net of credit notes) plus the fuel put in it.
 *
 *  Every figure is summed by the server in SQL
 *  (`GET /reports/vehicle-costs`, §A10) and shown as returned; this screen adds
 *  nothing up. Invoices that name neither a vehicle nor a job are reported
 *  separately by the server rather than spread over the fleet, and the screen
 *  says so instead of leaving the grand total to look short. The CSV export is
 *  the server's own table for the same filters. */
export function VehicleCostReport() {
  const { t } = usePreferences()
  const toast = useToast()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [groupBy, setGroupBy] = useState<VehicleCostGroupBy>('vehicle')
  const [vehicleId, setVehicleId] = useState('')
  const [fleetId, setFleetId] = useState('')

  const vehicles = useCollection('vehicles', { pageSize: 100 })
  const fleets = useCollection('fleets', { pageSize: 100 })

  const query: VehicleCostQuery = {
    from: from || undefined,
    to: to || undefined,
    groupBy,
    vehicleId: groupBy === 'vehicle' && vehicleId ? vehicleId : undefined,
    fleetId: fleetId || undefined,
  }
  const report = useQuery({
    queryKey: ['vehicle-cost-report', query],
    queryFn: () => vehicleCostsApi!.report(query),
    enabled: vehicleCostsApi !== null,
  })

  async function exportCsv() {
    try {
      const text = await vehicleCostsApi!.exportCsv(query)
      if (!downloadCsv(`vehicle-costs-${groupBy}-${new Date().toISOString().slice(0, 10)}.csv`, text)) {
        toast.show({ title: t('This device cannot save files.') })
      }
    } catch (cause) {
      toast.show({
        title: t('Could not export'),
        description: cause instanceof RepositoryError ? cause.message : t('Something went wrong. Nothing was saved.'),
      })
    }
  }

  const header = (
    <FeatureHeader
      icon="Truck"
      title={t('Vehicle Cost Report')}
      subtitle={t('Invoices and fuel per vehicle and per fleet')}
    />
  )

  if (vehicleCostsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Truck"
          title={t('Vehicle Cost Report')}
          collection="GET /reports/vehicle-costs (invoices and fuel per vehicle and per fleet)"
          detail={t(
            'Vehicle costs are summed by the server over your whole organization. Connect the API to see them — no figures are estimated here.',
          )}
        />
      </div>
    )
  }

  const data = report.data
  const totals = data?.totals
  const rows = (data?.rows ?? []) as CostRow[]
  const litres = totals ? (totals.fuelMilliLitres / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) : '—'

  const stats: Stat[] = [
    { label: 'Total cost', value: totals ? formatSar(fromHalalas(totals.totalCostHalalas)) : '—', caption: 'Invoices net of credits, plus fuel', highlight: true },
    { label: 'Workshop invoices', value: totals ? formatSar(fromHalalas(totals.jobsNetHalalas)) : '—', caption: 'Including VAT' },
    { label: 'Fuel', value: totals ? formatSar(fromHalalas(totals.fuelHalalas)) : '—', caption: `${litres} L` },
    { label: groupBy === 'fleet' ? 'Fleets' : 'Vehicles', value: rows.length, caption: 'With costs in range' },
  ]

  const money = (halalas: number, bold = false) => (
    <Money sar={fromHalalas(halalas)} className={bold ? 'font-semibold text-heading' : undefined} />
  )

  const columns: Column<CostRow>[] = [
    groupBy === 'vehicle'
      ? { header: 'Plate', cell: (r) => (isVehicleRow(r) ? r.plate : ''), code: true }
      : { header: 'Fleet', cell: (r) => (isVehicleRow(r) ? '' : r.fleetName) },
    groupBy === 'vehicle'
      ? { header: 'Vehicle', cell: (r) => (isVehicleRow(r) ? r.vehicleLabel : '') }
      : { header: 'Vehicles', cell: (r) => (isVehicleRow(r) ? '' : r.vehicleCount), className: 'text-end' },
    { header: 'Parts', cell: (r) => money(r.partsHalalas), className: 'text-end' },
    { header: 'Labour', cell: (r) => money(r.labourHalalas), className: 'text-end' },
    { header: 'Fees', cell: (r) => money(r.feesHalalas), className: 'text-end' },
    { header: 'VAT', cell: (r) => money(r.vatHalalas), className: 'text-end' },
    { header: 'Credited', cell: (r) => money(r.creditedHalalas), className: 'text-end' },
    { header: 'Fuel', cell: (r) => money(r.fuelHalalas), className: 'text-end' },
    { header: 'Total cost', cell: (r) => money(r.totalCostHalalas, true), className: 'text-end' },
  ]

  const rowKey = (r: CostRow) => (isVehicleRow(r) ? r.vehicleId : r.fleetId)
  const rowTitle = (r: CostRow) => (isVehicleRow(r) ? r.plate : r.fleetName)

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Group by')}</span>
          <Select value={groupBy} onChange={(event) => setGroupBy(event.target.value as VehicleCostGroupBy)} aria-label={t('Group by')}>
            <option value="vehicle">{t('Vehicle')}</option>
            <option value="fleet">{t('Fleet')}</option>
          </Select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Fleet')}</span>
          <Select value={fleetId} onChange={(event) => setFleetId(event.target.value)} aria-label={t('Filter by fleet')}>
            <option value="">{t('All fleets')}</option>
            {(fleets.data ?? []).map((fleet) => (
              <option key={fleet._id} value={fleet._id}>
                {fleet.name}
              </option>
            ))}
          </Select>
        </label>
        {groupBy === 'vehicle' ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted">{t('Vehicle')}</span>
            <Select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} aria-label={t('Filter by vehicle')}>
              <option value="">{t('All vehicles')}</option>
              {(vehicles.data ?? []).map((vehicle) => (
                <option key={vehicle._id} value={vehicle._id}>
                  {vehicle.plate}
                </option>
              ))}
            </Select>
          </label>
        ) : null}
        <ExportPrintActions onExport={() => void exportCsv()} exportDisabled={!data || rows.length === 0} />
      </div>

      {report.isLoading ? <Loading label={t('Loading the vehicle costs…')} /> : null}
      {report.isError ? <ErrorState description={report.error?.message} onRetry={() => void report.refetch()} /> : null}

      {data ? (
        <>
          <StatRow stats={stats} />
          <ServerTotalsNote endpoint="GET /reports/vehicle-costs" />
          {data.unattributed ? (
            <p className="m-0 rounded-lg border border-border bg-salis-blue/[.05] px-4 py-3 text-[13px] text-body">
              {t('Invoices that name no vehicle or job are not in the table:')}{' '}
              <Money sar={fromHalalas(data.unattributed.invoicedHalalas - data.unattributed.creditedHalalas)} className="font-semibold" />
            </p>
          ) : null}
          <DataTable
            caption="Vehicle cost report"
            columns={columns}
            rows={rows}
            rowKey={rowKey}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={rowTitle(r)} code />
                <MobileCardRow label={t('Parts')}>{money(r.partsHalalas)}</MobileCardRow>
                <MobileCardRow label={t('Labour')}>{money(r.labourHalalas)}</MobileCardRow>
                <MobileCardRow label={t('Fuel')}>{money(r.fuelHalalas)}</MobileCardRow>
                <MobileCardRow label={t('Total cost')}>{money(r.totalCostHalalas, true)}</MobileCardRow>
              </>
            )}
            empty={<EmptyState icon="Truck" title={t('No costs in this range')} />}
          />
        </>
      ) : null}
    </div>
  )
}
