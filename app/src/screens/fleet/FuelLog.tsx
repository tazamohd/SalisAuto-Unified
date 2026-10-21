import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { useCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AbsentNote, KpiGrid, Labeled, OpsPage, Section, useOpsAction, when } from '@/screens/workshop-ops/OpsKit'
import { EndpointLabel, OpsNote } from '@/screens/workshop/ops-notes'
import {
  fuelLogApi,
  type FuelImportResult,
  type FuelReconciliation,
  type FuelReconciliationRow,
} from '@/data/repository'

/** Fuel Log (MM-04, N05). What each vehicle was put in, and the two ways a
 *  fill-up fails to add up.
 *
 *  A fill is a **receipt**: litres, the price per litre, the odometer and the
 *  station are what the pump said, and the total is derived from them once, on
 *  the server. The CSV is the first way in, because a garage's fuel history
 *  already exists as a spreadsheet — the pump's own app, a fuel-card
 *  provider's report — and the import resolves the plate on each row to the
 *  car it names.
 *
 *  **The reconciliation flags; it never refuses.** An odometer that went
 *  backwards, and more litres than the tank holds, are shown as what they are:
 *  a receipt that contradicts the previous one, and a receipt a garage needs to
 *  have recorded. Importing one is not a mistake to be prevented, it is a fact
 *  to be kept.
 *
 *  **What is not measured, and is named rather than zeroed.** A vehicle with
 *  no recorded tank size cannot be judged on litres at all, so it is counted
 *  as unmeasured and never as passing. A fill with no odometer has nothing to
 *  be compared to. And there is no consumption figure here — litres per 100 km
 *  needs a full tank at both ends, and nothing records when a tank was last
 *  full.
 */
type FuelLog = RowOf<'fuelLogs'>

/** The columns a fuel file accepts, shown in the import dialog so the header
 *  row is not a guess. */
const CSV_COLUMNS = 'plate, filledAt, litres, priceHalalasPerLitre, odometerKm, driverName, station, notes'

function issueLabel(issue: string): string {
  return issue === 'odometer_backwards' ? 'Odometer went backwards' : 'Litres above tank size'
}

export function FuelLog() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const logs = useCollection('fuelLogs')
  const action = useOpsAction(['fuelLogs'])
  /* Checking a file and writing one are two grants, exactly as the server
   * checks them (`server/src/routes/fuel-logs.ts`): `vehicles:c` to look at
   * the file at all, and `admin:c` to write it, because writing a thousand
   * receipts in one request is an administrative act. A role that may check a
   * file but not write one is told so, rather than offered a button that
   * answers 403. */
  const mayCheck = can('vehicles', 'c')
  const mayImport = can('admin', 'c')

  const [query, setQuery] = useState('')
  const [importing, setImporting] = useState(false)
  const [csv, setCsv] = useState('')
  const [checked, setChecked] = useState<FuelImportResult | null>(null)
  const [busy, setBusy] = useState(false)

  const reconciliation = useQuery<FuelReconciliation>({
    queryKey: ['fuel-logs', 'reconciliation'],
    queryFn: () => fuelLogApi!.reconciliation(),
    enabled: fuelLogApi !== null,
  })

  const rows = useMemo(() => {
    const all = (logs.data ?? []) as readonly FuelLog[]
    const needle = query.trim().toLowerCase()
    if (!needle) return all
    return all.filter((row) =>
      [row.vehicleLabel, row.station, row.driverName ?? ''].some((value) => value.toLowerCase().includes(needle)),
    )
  }, [logs.data, query])

  const report = reconciliation.data

  const logColumns: Column<FuelLog>[] = [
    { header: 'Vehicle', cell: (row) => <span className="font-medium text-heading">{row.vehicleLabel}</span> },
    { header: 'Date', cell: (row) => when(row.filledAt, language), code: true },
    { header: 'Litres', cell: (row) => `${row.litres} L`, code: true },
    {
      header: 'Price per litre',
      cell: (row) => `${(row.priceHalalasPerLitre / 100).toFixed(2)} SAR`,
      code: true,
    },
    { header: 'Total', cell: (row) => row.totalFormatted, code: true },
    {
      header: 'Odometer',
      cell: (row) => (row.odometerKm === null ? <span className="text-muted">{t('Not recorded')}</span> : `${row.odometerKm} km`),
      code: true,
    },
    { header: 'Driver', cell: (row) => row.driverName ?? <span className="text-muted">{t('Not recorded')}</span> },
    { header: 'Station', cell: (row) => row.station },
  ]

  const flaggedColumns: Column<FuelReconciliationRow>[] = [
    { header: 'Vehicle', cell: (row) => <span className="font-medium text-heading">{row.vehicleLabel}</span> },
    { header: 'Date', cell: (row) => when(row.filledAt, language), code: true },
    { header: 'Litres', cell: (row) => `${row.litres} L`, code: true },
    {
      header: 'Odometer',
      cell: (row) => (row.odometerKm === null ? <span className="text-muted">{t('Not recorded')}</span> : `${row.odometerKm} km`),
      code: true,
    },
    { header: 'Station', cell: (row) => row.station },
    {
      header: 'What does not add up',
      cell: (row) => (
        <span className="flex flex-wrap gap-1">
          {row.issues.map((issue) => (
            <Badge key={issue} background="var(--tint-orange)" color="var(--salis-orange)">
              <Icon name="AlertTriangle" size={12} />
              {t(issueLabel(issue))}
            </Badge>
          ))}
        </span>
      ),
    },
    {
      header: 'How far',
      cell: (row) =>
        row.odometerDropKm !== null ? (
          <span className="text-salis-orange">−{row.odometerDropKm} km</span>
        ) : row.overCapacityLitres !== null ? (
          <span className="text-salis-orange">+{row.overCapacityLitres} L</span>
        ) : (
          <span className="text-muted">—</span>
        ),
      code: true,
    },
  ]

  const check = async () => {
    if (fuelLogApi === null) return
    setBusy(true)
    try {
      setChecked(await fuelLogApi.importCsv(csv, true))
    } catch (cause) {
      setChecked(null)
      action.run(async () => {
        throw cause
      }, 'That did not go through')
    } finally {
      setBusy(false)
    }
  }

  const commit = async () => {
    if (fuelLogApi === null) return
    setBusy(true)
    try {
      const result = await fuelLogApi.importCsv(csv, false)
      setChecked(result)
      void client.invalidateQueries({ queryKey: ['fuelLogs'] })
      void client.invalidateQueries({ queryKey: ['fuel-logs'] })
      void logs.refetch()
    } catch (cause) {
      action.run(async () => {
        throw cause
      }, 'That did not go through')
    } finally {
      setBusy(false)
    }
  }

  const kpis = report
    ? [
        { label: t('Fills'), value: String(report.fills), icon: 'Fuel' },
        { label: t('Flagged'), value: String(report.flagged), icon: 'AlertTriangle', attention: report.flagged > 0 },
        { label: t('Odometer went backwards'), value: String(report.odometerBackwards), icon: 'TrendingDown' },
        { label: t('Above tank size'), value: String(report.aboveTankCapacity), icon: 'Droplet' },
      ]
    : []

  return (
    <OpsPage
      icon="Fuel"
      title={t('Fuel Log')}
      subtitle={t('What each vehicle was put in, and what does not add up')}
      action={
        mayCheck ? (
          <Button size="sm" variant="outline" onClick={() => setImporting(true)} disabled={fuelLogApi === null}>
            <Icon name="Upload" size={14} />
            {t('Import fuel file')}
          </Button>
        ) : null
      }
    >
      {fuelLogApi === null ? (
        <OpsNote title="The reconciliation is computed by the server">
          {t('It reads the fills of every vehicle against the previous fill on the same car, which needs the API this build does not have:')}{' '}
          <EndpointLabel path="GET /fuel-logs/reconciliation" />
        </OpsNote>
      ) : null}

      <KpiGrid kpis={kpis} />

      <AbsentNote>
        {t(
          'A vehicle with no recorded tank size cannot be checked against its tank, and a fill with no odometer has nothing to be compared to. Neither is a pass: they are counted as unmeasured. There is no consumption figure — litres per 100 km needs a full tank at both ends, and nothing records when a tank was last full.',
        )}
      </AbsentNote>

      <Section title={t('Reconciliation')}>
        {reconciliation.isError ? (
          <ErrorState description={reconciliation.error?.message} onRetry={() => void reconciliation.refetch()} />
        ) : reconciliation.isLoading || !report ? (
          <Loading />
        ) : (
          <>
            <OpsNote title="How a fill is judged">
              {t(
                'Two rules, each a comparison with something else: an odometer lower than the previous fill on the same vehicle, and more litres than that vehicle’s recorded tank size. A receipt that breaks a rule is still a receipt — it is flagged, never refused.',
              )}
            </OpsNote>
            {report.vehiclesWithoutTankSize > 0 ? (
              <OpsNote title="Unmeasured vehicles" icon="Droplet">
                {t('Some vehicles have no recorded tank size, so their fills cannot be checked against a tank.')}
                <span className="ms-1 font-mono">{report.vehiclesWithoutTankSize}</span>
              </OpsNote>
            ) : null}
            <DataTable
              caption={t('Fuel reconciliation')}
              columns={flaggedColumns}
              rows={report.rows}
              rowKey={(row) => row.id}
              empty={
                <EmptyState
                  icon="CheckCircle"
                  title={t('Nothing flagged')}
                  description={t('Every fill that could be checked adds up.')}
                />
              }
              mobileCard={(row) => (
                <>
                  <MobileCardHeader title={row.vehicleLabel} trailing={<Badge background="var(--tint-orange)" color="var(--salis-orange)">{t('Flagged')}</Badge>} />
                  <MobileCardRow label={t('Litres')} value={`${row.litres} L`} />
                  <MobileCardRow label={t('Odometer')} value={row.odometerKm === null ? t('Not recorded') : `${row.odometerKm} km`} />
                  <MobileCardRow label={t('Station')} value={row.station} />
                  <MobileCardRow label={t('What does not add up')} value={row.issues.map((issue) => t(issueLabel(issue))).join(', ')} />
                </>
              )}
            />
          </>
        )}
      </Section>

      <Section title={t('Fills')}>
        {logs.isError ? (
          <ErrorState description={logs.error?.message} onRetry={() => void logs.refetch()} />
        ) : (
          <>
            <div className="max-w-sm">
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Search by vehicle, station or driver...')}
                aria-label={t('Search fuel fills')}
              />
            </div>
            <DataTable
              caption={t('Fuel fills')}
              columns={logColumns}
              rows={rows}
              loading={logs.isLoading}
              rowKey={(row) => row._id ?? `${row.vehicleId}-${row.filledAt}`}
              empty={
                <EmptyState
                  icon="Fuel"
                  title={t('No fills yet')}
                  description={t('A fill appears here when a fuel file is imported, or when one is recorded.')}
                />
              }
              mobileCard={(row) => (
                <>
                  <MobileCardHeader title={row.vehicleLabel} trailing={<span className="font-mono text-xs">{row.totalFormatted}</span>} />
                  <MobileCardRow label={t('Date')} value={when(row.filledAt, language)} />
                  <MobileCardRow label={t('Litres')} value={`${row.litres} L`} />
                  <MobileCardRow label={t('Station')} value={row.station} />
                  <MobileCardRow label={t('Odometer')} value={row.odometerKm === null ? t('Not recorded') : `${row.odometerKm} km`} />
                </>
              )}
            />
          </>
        )}
      </Section>

      <Modal
        open={importing}
        onClose={() => {
          setImporting(false)
          setCsv('')
          setChecked(null)
        }}
        title={t('Import fuel file')}
        icon="Upload"
        footer={
          <>
            <Button onClick={() => void check()} disabled={busy || csv.trim() === ''}>
              {t('Check file')}
            </Button>
            <Button
              onClick={() => void commit()}
              disabled={busy || csv.trim() === '' || !mayImport || checked === null || checked.valid === 0 || checked.errors.length > 0}
            >
              {t('Import')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <OpsNote title="The columns a fuel file carries">
            {t('One row per fill. The plate names the car, and the date is the day of the fill.')}
            <span dir="ltr" className="mt-2 block font-mono text-xs">
              {CSV_COLUMNS}
            </span>
          </OpsNote>
          <Labeled label={t('Paste the file')}>
            <textarea
              className="min-h-32 w-full rounded-lg border border-line bg-surface p-2 font-mono text-xs"
              dir="ltr"
              value={csv}
              onChange={(event) => {
                setCsv(event.target.value)
                setChecked(null)
              }}
              aria-label={t('Paste the file')}
            />
          </Labeled>
          {checked !== null ? (
            <OpsNote title={checked.dryRun ? 'What the file contains' : 'What was imported'} icon="CheckCircle">
              {t('Rows read, ready to import, and written.')}
              <span className="ms-1 font-mono">{`${checked.rows} / ${checked.valid} / ${checked.created}`}</span>
              {t('Problems found.')}
              <span className="ms-1 font-mono">{checked.errors.length}</span>
              {checked.errors.length > 0 ? (
                <ul className="mt-2 flex flex-col gap-1">
                  {checked.errors.map((problem) => (
                    <li key={`${problem.line}-${problem.column ?? ''}`} className="text-xs">
                      <span className="font-mono">{t('Line')}</span> {problem.line}
                      {problem.column ? (
                        <>
                          {' · '}
                          <span className="font-mono">{problem.column}</span>
                        </>
                      ) : null}
                      {' — '}
                      {problem.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </OpsNote>
          ) : null}
          {checked !== null && checked.errors.length > 0 ? (
            <AbsentNote>{t('A file with any problem in it is refused whole — nothing is imported from it.')}</AbsentNote>
          ) : null}
          {!mayImport ? (
            <AbsentNote>{t('Your role may check a fuel file but not write one — writing a file of fills is an administrative act.')}</AbsentNote>
          ) : null}
        </div>
      </Modal>
    </OpsPage>
  )
}
