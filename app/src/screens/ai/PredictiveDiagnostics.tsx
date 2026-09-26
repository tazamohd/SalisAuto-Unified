import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type DiagnosticsFrequency } from '@/data/repository'
import { DateCell, LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { Pill, type Tone } from '@/screens/compliance/shared'
import { MethodNote, Num, PredictivePage, pct } from './predictive-kit'

/** Predictive Diagnostics (BLK-013 wave 2, pack AJ; feature-map 038).
 *  Rendered "Predictions", "High Risk" and a "Model Confidence" tile at zero.
 *
 *  There is no model, so nothing here predicts a fault's likelihood or its
 *  window. `GET /predictive/diagnostics` is a frequency analysis of what the
 *  workshop has recorded, labelled as exactly that: which trouble codes OBD
 *  devices have read (readings from the mock bridge excluded), and which
 *  inspection findings recur on each make and model, with the share of that
 *  make's inspected jobs they appeared on. Trouble-code readings are recorded
 *  against a device, not a vehicle, so they are not split by make/model. */
type Finding = DiagnosticsFrequency['findings'][number]
type Dtc = DiagnosticsFrequency['dtc'][number]

const SEVERITY: Record<string, { label: string; tone: Tone }> = {
  monitor: { label: 'Monitor', tone: 'neutral' },
  attention: { label: 'Attention', tone: 'bright' },
  urgent: { label: 'Urgent', tone: 'orange' },
  unsafe: { label: 'Unsafe', tone: 'orange' },
}

export function PredictiveDiagnostics() {
  const { t } = usePreferences()
  const diagnostics = useQuery({
    queryKey: ['predictive', 'diagnostics'],
    queryFn: () => predictiveApi!.diagnostics(),
    enabled: predictiveApi !== null,
  })

  const page = (children: ReactNode) => (
    <PredictivePage icon="Activity" title="Predictive Diagnostics" subtitle="Recurring trouble codes and inspection findings">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return page(<LiveOnlyNotice endpoint="predictive/diagnostics" />)
  if (diagnostics.isError) return page(<ErrorState description={diagnostics.error?.message} onRetry={() => void diagnostics.refetch()} />)
  const data = diagnostics.data

  const severity = (value: string) => {
    const entry = SEVERITY[value] ?? { label: value, tone: 'neutral' as Tone }
    return <Pill tone={entry.tone}>{t(entry.label)}</Pill>
  }

  const findingColumns: Column<Finding>[] = [
    { header: 'Make & model', cell: (f) => f.makeModel },
    { header: 'Finding', cell: (f) => `${f.category} · ${f.item}` },
    { header: 'Jobs with it', cell: (f) => <Num>{f.jobs} / {f.inspectedJobs}</Num> },
    { header: 'Share', cell: (f) => <Num>{pct(f.shareBps)}</Num> },
    { header: 'Vehicles', cell: (f) => <Num>{f.vehicles}</Num> },
    { header: 'Worst recorded', cell: (f) => severity(f.worstSeverity) },
    { header: 'Last recorded', cell: (f) => <DateCell value={f.lastRecordedAt} /> },
  ]
  const dtcColumns: Column<Dtc>[] = [
    { header: 'Code', cell: (d) => d.code, code: true },
    { header: 'Description', cell: (d) => d.description ?? <span className="text-muted">—</span> },
    { header: 'Readings', cell: (d) => <Num>{d.readings}</Num> },
    { header: 'Devices', cell: (d) => <Num>{d.devices}</Num> },
    { header: 'Last read', cell: (d) => <DateCell value={d.lastReadAt} /> },
  ]

  return page(
    <>
      <MethodNote>
        {t('Frequency counts of what has been recorded — no likelihood or failure window is predicted. Findings: inspection points recorded as anything other than OK, counted per make and model, with the share of that make’s inspected jobs they appeared on. Trouble codes: readings recorded by OBD devices, excluding the mock bridge; readings are recorded per device, not per vehicle, so they are not split by make and model.')}
      </MethodNote>

      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          <KpiCard label={t('Makes/models inspected')} value={String(data.summary.makeModelsInspected)} icon="Car" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Findings on more than one job')} value={String(data.summary.recurringFindings)} icon="RefreshCw" bg="var(--tint-orange)" fg="var(--salis-orange)" />
          <KpiCard label={t('Trouble codes read')} value={String(data.summary.distinctCodes)} icon="Activity" bg="var(--tint-blue)" fg="var(--salis-blue)" />
          <KpiCard label={t('Readings')} value={String(data.summary.readings)} icon="Gauge" bg="var(--tint-neutral)" fg="var(--text-muted)" />
        </div>
      ) : null}

      <Card className="p-4">
        <Tabs defaultTab="findings">
          <TabList label="Diagnostic frequency views">
            <Tab id="findings">{t('Inspection findings by make and model')}</Tab>
            <Tab id="dtc">{t('Trouble codes')}</Tab>
          </TabList>
          <TabPanel id="findings" className="pt-3">
            <DataTable
              caption="Recurring inspection findings"
              columns={findingColumns}
              rows={data?.findings ?? []}
              loading={diagnostics.isLoading}
              rowKey={(f) => `${f.makeModel}|${f.category}|${f.item}`}
              empty={<EmptyState icon="ClipboardCheck" title={t('No inspection findings recorded yet')} />}
              mobileCard={(f) => (
                <>
                  <MobileCardHeader title={f.item} trailing={severity(f.worstSeverity)} />
                  <MobileCardRow label={t('Make & model')}>{f.makeModel}</MobileCardRow>
                  <MobileCardRow label={t('Jobs with it')}>
                    {f.jobs} / {f.inspectedJobs} ({pct(f.shareBps)})
                  </MobileCardRow>
                </>
              )}
            />
          </TabPanel>
          <TabPanel id="dtc" className="flex flex-col gap-2 pt-3">
            {data && data.mockReadingsExcluded > 0 ? (
              <p className="m-0 text-[12.5px] text-muted">
                {t('Readings from the mock bridge left out:')} <Num>{data.mockReadingsExcluded}</Num>
              </p>
            ) : null}
            <DataTable
              caption="Trouble codes read"
              columns={dtcColumns}
              rows={data?.dtc ?? []}
              loading={diagnostics.isLoading}
              rowKey={(d) => d.code}
              empty={<EmptyState icon="Activity" title={t('No trouble codes recorded yet')} />}
              mobileCard={(d) => (
                <>
                  <MobileCardHeader title={d.code} />
                  <MobileCardRow label={t('Readings')}>{d.readings}</MobileCardRow>
                  <MobileCardRow label={t('Devices')}>{d.devices}</MobileCardRow>
                </>
              )}
            />
          </TabPanel>
        </Tabs>
      </Card>
    </>,
  )
}
