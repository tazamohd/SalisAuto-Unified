import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader, Section, StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Money, formatSar } from '@/components/ui/Money'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  vehicleCostApi,
  type FleetCostRow,
  type VehicleCostReport,
  type VehicleCostRow,
} from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import { DateRangeFilter, ExportPrintActions, ServerScopeNote, ServerTotalsNote } from '../accounting/ReportControls'
import { EndpointLabel, OpsNote } from './ops-notes'
import { refusalText } from '@/lib/refusal-text'

/** Per-vehicle cost of ownership (MM-05) — what keeping a vehicle running has
 *  actually cost, per vehicle and per fleet, over a date window.
 *
 *  The screen displays; it never sums. Every figure below is the server's own
 *  (`GET /vehicle-costs`), summed over the caller's whole organization rather
 *  than over the rows on the page — so the fleet rows and the totals are not
 *  this browser adding up a list, and `ServerTotalsNote` says so beside them.
 *
 *  **The four buckets do not overlap, and the screen says so.** Work is what
 *  the workshop billed, fuel what the pump billed, insurance what the insurer
 *  charged, towing what the tow truck charged. Parts and labour are a
 *  *breakdown of* the work subtotal, not extra money beside it — a report that
 *  added them on top would count every part twice.
 *
 *  **What is absent, is absent.** A vehicle with no odometer reading before the
 *  window has no distance covered in it, so its cost per kilometre is shown as
 *  "not measured", never as zero. A tow request with no fee recorded adds
 *  nothing to the towing total and is counted separately, so the missing money
 *  is visible rather than free.
 */

const ENDPOINT = 'GET /vehicle-costs'

/** A money cell. The halalas are the server's; the division is a display
 *  conversion and is never fed back into a calculation. */
function Amount({ halalas, strong }: { halalas: number; strong?: boolean }) {
  return <Money sar={fromHalalas(halalas)} className={strong ? 'font-semibold' : undefined} />
}

/** "Not measured" for a figure nobody recorded. */
function NotMeasured({ label }: { label: string }) {
  const { t } = usePreferences()
  return <span className="text-muted">{t(label)}</span>
}

export function VehicleCostReport() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [scope, setScope] = useState<'vehicles' | 'fleets'>('vehicles')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const range = useMemo(() => ({ from: from || undefined, to: to || undefined }), [from, to])

  const costs = useQuery<VehicleCostReport>({
    queryKey: ['vehicle-costs', from, to],
    queryFn: () => vehicleCostApi!.report(range),
    enabled: vehicleCostApi !== null,
  })

  /** Saves the server's CSV as a file the browser downloads. The figures in
   *  the file are the figures on the screen — the same endpoint, the same
   *  window. */
  async function downloadCsv(which: 'vehicles' | 'fleets'): Promise<void> {
    if (vehicleCostApi === null) return
    setExporting(true)
    setExportError(null)
    try {
      const csv = await vehicleCostApi.exportCsv({ ...range, scope: which })
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `vehicle-costs-${which}-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      setExportError(refusalText(error, t, rtl))
    } finally {
      setExporting(false)
    }
  }

  const vehicleColumns: Column<VehicleCostRow>[] = [
    { header: t('Plate'), cell: (r) => r.plate, code: true },
    { header: t('Vehicle'), cell: (r) => r.makeModel },
    { header: t('Fleet'), cell: (r) => r.fleetName ?? <NotMeasured label="No fleet" /> },
    { header: t('Job cards'), cell: (r) => String(r.jobCards), className: 'text-end' },
    { header: t('Work'), cell: (r) => <Amount halalas={r.workHalalas} />, className: 'text-end' },
    { header: t('Parts'), cell: (r) => <Amount halalas={r.partsHalalas} />, className: 'text-end' },
    { header: t('Labour'), cell: (r) => <Amount halalas={r.labourHalalas} />, className: 'text-end' },
    { header: t('Fuel'), cell: (r) => <Amount halalas={r.fuelHalalas} />, className: 'text-end' },
    { header: t('Insurance'), cell: (r) => <Amount halalas={r.insuranceHalalas} />, className: 'text-end' },
    { header: t('Towing'), cell: (r) => <Amount halalas={r.towingHalalas} />, className: 'text-end' },
    { header: t('Total cost'), cell: (r) => <Amount halalas={r.totalCostHalalas} strong />, className: 'text-end' },
    {
      header: t('Cost per km'),
      cell: (r) =>
        r.costPerKmHalalas === null ? (
          <NotMeasured label="Not measured" />
        ) : (
          <Amount halalas={r.costPerKmHalalas} />
        ),
      className: 'text-end',
    },
  ]

  const fleetColumns: Column<FleetCostRow>[] = [
    { header: t('Fleet'), cell: (r) => r.fleetName ?? '' },
    { header: t('Vehicles'), cell: (r) => String(r.vehicleCount), className: 'text-end' },
    { header: t('Work'), cell: (r) => <Amount halalas={r.workHalalas} />, className: 'text-end' },
    { header: t('Parts'), cell: (r) => <Amount halalas={r.partsHalalas} />, className: 'text-end' },
    { header: t('Labour'), cell: (r) => <Amount halalas={r.labourHalalas} />, className: 'text-end' },
    { header: t('Fuel'), cell: (r) => <Amount halalas={r.fuelHalalas} />, className: 'text-end' },
    { header: t('Insurance'), cell: (r) => <Amount halalas={r.insuranceHalalas} />, className: 'text-end' },
    { header: t('Towing'), cell: (r) => <Amount halalas={r.towingHalalas} />, className: 'text-end' },
    { header: t('Total cost'), cell: (r) => <Amount halalas={r.totalCostHalalas} strong />, className: 'text-end' },
  ]

  const header = (
    <FeatureHeader
      icon="Wallet"
      title={t('Vehicle Cost Report')}
      subtitle={t('Total cost of ownership per vehicle and per fleet')}
    />
  )

  const controls = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <DateRangeFilter from={from} to={to} onFrom={setFrom} onTo={setTo} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Export sheet')}</span>
          <Select
            value={scope}
            onChange={(event) => setScope(event.target.value as 'vehicles' | 'fleets')}
            aria-label={t('Export sheet')}
            size="sm"
          >
            <option value="vehicles">{t('Per vehicle')}</option>
            <option value="fleets">{t('Per fleet')}</option>
          </Select>
        </label>
        <ExportPrintActions onExport={() => void downloadCsv(scope)} exportDisabled={exporting} />
      </div>
    </div>
  )

  if (vehicleCostApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <OpsNote title="The cost report is computed by the server" icon="Wallet">
            {t(
              'It rolls up invoices, invoice lines, fuel logs, insurance policies and tow requests across every vehicle, which needs the API this build does not have:',
            )}{' '}
            <EndpointLabel path={ENDPOINT} />
          </OpsNote>
        </Card>
      </div>
    )
  }

  if (costs.isError) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <Card className="p-6">
          <ErrorState description={costs.error?.message} onRetry={() => void costs.refetch()} />
        </Card>
      </div>
    )
  }

  if (costs.isLoading || !costs.data) {
    return <Loading label={t('Loading the cost report…')} />
  }

  const data = costs.data
  const totals = data.totals

  const stats: Stat[] = [
    {
      label: t('Total cost'),
      value: formatSar(fromHalalas(totals.totalCostHalalas)),
      caption: t('Across the selected range'),
      highlight: true,
    },
    {
      label: t('Work'),
      value: formatSar(fromHalalas(totals.workHalalas)),
      caption: t('What the workshop billed'),
    },
    {
      label: t('Fuel'),
      value: formatSar(fromHalalas(totals.fuelHalalas)),
      caption: t('What the fuel cost'),
    },
    {
      label: t('Insurance'),
      value: formatSar(fromHalalas(totals.insuranceHalalas)),
      caption: t('What the premiums cost'),
    },
    {
      label: t('Towing'),
      value: formatSar(fromHalalas(totals.towingHalalas)),
      caption: t('What the tow trucks charged'),
    },
  ]

  const breakdownNote = (
    <OpsNote title="How the total is built">
      {t(
        'The four buckets do not overlap: work is what the workshop billed, fuel what the pump billed, insurance what the insurer charged, and towing what the tow truck charged. Parts and labour are a breakdown of the work subtotal, not money added on top of it — a report that added them on top would count every part twice. A halala the split cannot place is reported as unallocated rather than absorbed into a bucket to make the columns tie.',
      )}
    </OpsNote>
  )

  const notMeasuredNote = (
    <OpsNote title="Not measured here" icon="Gauge">
      {t(
        'Cost per kilometre needs a distance covered inside the range, which needs an odometer reading before the range started. A vehicle without one shows the figure as not measured, never as zero — a zero would say the car was free to drive. A tow request with no fee recorded adds nothing to the towing total and is counted separately, so the money nobody recorded stays visible.',
      )}
    </OpsNote>
  )

  const body = (
    <>
      <StatRow stats={stats} />
      <ServerTotalsNote endpoint={ENDPOINT} />
      {totals.unattributedWorkHalalas > 0 ? (
        <p className="m-0 text-[12px] text-salis-orange-ink">
          {t(
            'Some work in this range names no vehicle you can see, so it is reported apart from the vehicles rather than spread across them:',
          )}{' '}
          <Amount halalas={totals.unattributedWorkHalalas} />
        </p>
      ) : null}
      {breakdownNote}
      {notMeasuredNote}
      {controls}
      {exportError ? (
        <p className="m-0 text-[12px] text-salis-orange-ink" role="alert">
          {exportError}
        </p>
      ) : null}

      <Section title={t('Per vehicle')} subtitle={t('Every vehicle in your scope, most expensive first')}>
        {data.vehicles.length === 0 ? (
          <EmptyState
            icon="Car"
            title={t('No vehicles yet')}
            description={t('Vehicles appear here once they are registered.')}
          />
        ) : (
          <>
            <DataTable
              caption={t('Vehicle cost report')}
              columns={vehicleColumns}
              rows={data.vehicles}
              rowKey={(r) => r.vehicleId}
              mobileCard={(r) => (
                <>
                  <MobileCardHeader title={r.plate} code trailing={<Amount halalas={r.totalCostHalalas} strong />} />
                  <MobileCardRow label={t('Vehicle')} value={r.makeModel} />
                  <MobileCardRow label={t('Fleet')} value={r.fleetName ?? t('No fleet')} />
                  <MobileCardRow label={t('Job cards')} value={String(r.jobCards)} />
                  <MobileCardRow label={t('Work')}>
                    <Amount halalas={r.workHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Parts')}>
                    <Amount halalas={r.partsHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Labour')}>
                    <Amount halalas={r.labourHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Fuel')}>
                    <Amount halalas={r.fuelHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Insurance')}>
                    <Amount halalas={r.insuranceHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Towing')}>
                    <Amount halalas={r.towingHalalas} />
                  </MobileCardRow>
                  <MobileCardRow label={t('Cost per km')}>
                    {r.costPerKmHalalas === null ? (
                      <span className="text-muted">{t('Not measured')}</span>
                    ) : (
                      <Amount halalas={r.costPerKmHalalas} />
                    )}
                  </MobileCardRow>
                </>
              )}
            />
            {data.vehiclesTruncated ? (
              <p className="m-0 text-[12px] text-muted">
                {t('The list stops at 200 vehicles; the totals above cover every vehicle in your scope.')}
              </p>
            ) : null}
          </>
        )}
      </Section>

      <Section title={t('Per fleet')} subtitle={t('Vehicles grouped by the fleet they belong to')}>
        {data.fleets.length === 0 ? (
          <EmptyState
            icon="Truck"
            title={t('No fleets yet')}
            description={t('A fleet appears here once a customer of yours is placed in one.')}
          />
        ) : (
          <DataTable
            caption={t('Fleet cost report')}
            columns={fleetColumns}
            rows={data.fleets}
            rowKey={(r) => r.fleetId ?? r.vehicleId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.fleetName ?? ''} trailing={<Amount halalas={r.totalCostHalalas} strong />} />
                <MobileCardRow label={t('Vehicles')} value={String(r.vehicleCount)} />
                <MobileCardRow label={t('Work')}>
                  <Amount halalas={r.workHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Fuel')}>
                  <Amount halalas={r.fuelHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Insurance')}>
                  <Amount halalas={r.insuranceHalalas} />
                </MobileCardRow>
                <MobileCardRow label={t('Towing')}>
                  <Amount halalas={r.towingHalalas} />
                </MobileCardRow>
              </>
            )}
          />
        )}
      </Section>

      <ServerScopeNote />
    </>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader
          icon="Wallet"
          title={t('Vehicle Cost Report')}
          subtitle={t('Total cost of ownership per vehicle and per fleet')}
        />
        {body}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {body}
    </div>
  )
}
