import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Money } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { aiApi, type Confidence, type RecommendationKind } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { AiApiGap, ConfidenceBadge, DeterministicNote, ExplainPanel, aiErrorMessage } from './AiShared'

/** The AI2 recommenders and predictors (batch 8).
 *
 *  Seven feature-map screens that were PRODUCT backlog — "AI" in the title,
 *  nothing behind it — now read deterministic and statistical results the
 *  server computes from this workshop's own records:
 *
 *  | Screen | Endpoint | Method |
 *  |---|---|---|
 *  | Smart Parts Recommender / Recommendations | `/ai/recommend/parts` | co-occurrence on past estimates |
 *  | Smart Assignment | `/ai/recommend/assignment` | specialty match + history − load |
 *  | AI Scheduling | `/ai/recommend/schedule` | free bay windows on a 30-minute grid |
 *  | Predictive Maintenance | `/ai/predict/maintenance` | mean visit interval ± 80% band |
 *  | Predictive Diagnostics | `/ai/predict/diagnostics` | recurring codes + smoothed peer rates |
 *  | Smart Inventory Forecasting | `/ai/predict/inventory` | reorder point = μL + z·σ·√L |
 *
 *  No model produces any figure here. A model is involved only if the user
 *  presses "Explain this", and then it is handed the computed result and asked
 *  to put it into words (`ExplainPanel`). Each result carries its confidence
 *  and the sample it came from, so a ranking from three records does not look
 *  like one from three hundred. */

function Frame({
  icon,
  title,
  subtitle,
  picker,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  picker?: ReactNode
  children: ReactNode
}) {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
      ) : (
        <PageHeader icon={icon} title={t(title)} subtitle={t(subtitle)} />
      )}
      {!aiApi ? (
        <AiApiGap icon={icon} />
      ) : (
        <>
          {picker ? <Card className="flex flex-wrap items-end gap-3 p-4">{picker}</Card> : null}
          {children}
        </>
      )}
    </div>
  )
}

function Result<T extends object>({
  query,
  kind,
  subjectRef,
  empty,
  children,
}: {
  query: { data?: T; isLoading: boolean; isError: boolean; error: unknown; fetchStatus: string }
  kind: RecommendationKind
  subjectRef?: string
  empty: boolean
  children: (data: T) => ReactNode
}) {
  const { t, rtl } = usePreferences()
  /* A failed read is also idle with no data, so the failure is checked first:
   * otherwise it would render nothing at all. */
  if (query.isError) return <Alert variant="warning">{aiErrorMessage(query.error, t, rtl)}</Alert>
  if (query.fetchStatus === 'idle' && !query.data) return null
  if (query.isLoading) return <Loading />
  if (!query.data) return null
  /* Most results carry one overall confidence; the inventory forecast grades
   * each row instead. */
  const confidence = (query.data as { confidence?: Confidence }).confidence
  return (
    <>
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <DeterministicNote />
          {confidence ? <ConfidenceBadge value={confidence} /> : null}
        </div>
        {empty ? (
          <EmptyState icon="SearchX" title={t('No result yet')} description={t('There is not enough history in your records to compute this yet.')} />
        ) : (
          children(query.data)
        )}
      </Card>
      <ExplainPanel kind={kind} subjectRef={subjectRef} result={query.data} />
    </>
  )
}

function JobPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = usePreferences()
  const jobs = useCollection('jobs', { pageSize: 100, sort: 'createdAt:desc' })
  return (
    <label className="flex min-w-[260px] flex-1 flex-col gap-1 text-[12px] text-muted">
      {t('Job card')}
      <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('Job card')}>
        <option value="">{t('Choose a job card')}</option>
        {(jobs.data ?? []).map((job) =>
          job._id ? (
            <option key={job._id} value={job._id}>
              {job.id} · {job.cust} · {job.veh}
            </option>
          ) : null,
        )}
      </Select>
    </label>
  )
}

function VehiclePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = usePreferences()
  const vehicles = useCollection('vehicles', { pageSize: 100 })
  return (
    <label className="flex min-w-[260px] flex-1 flex-col gap-1 text-[12px] text-muted">
      {t('Vehicle')}
      <Select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('Vehicle')}>
        <option value="">{t('Choose a vehicle')}</option>
        {(vehicles.data ?? []).map((vehicle) =>
          vehicle._id ? (
            <option key={vehicle._id} value={vehicle._id}>
              {vehicle.plate} · {vehicle.make}
            </option>
          ) : null,
        )}
      </Select>
    </label>
  )
}

const pct = (value: number) => `${Math.round(value * 100)}%`

/* ------------------------------------------------------------------ parts */

export function SmartPartsRecommendations({ title = 'Smart Parts Recommendations' }: { title?: string } = {}) {
  const { t } = usePreferences()
  const [jobId, setJobId] = useState('')
  const query = useQuery({
    queryKey: ['ai', 'recommend', 'parts', jobId],
    queryFn: () => aiApi!.recommendParts(jobId),
    enabled: aiApi !== null && jobId !== '',
  })
  return (
    <Frame icon="Package" title={title} subtitle="Parts your past estimates for the same work used" picker={<JobPicker value={jobId} onChange={setJobId} />}>
      <Result query={query} kind="parts" subjectRef={jobId} empty={(query.data?.recommendations.length ?? 0) === 0}>
        {(data) => (
          <>
            <p className="text-[12px] text-muted">
              {t('Based on')} {data.basis.serviceEstimates} {t('estimates for this service and')} {data.basis.makeEstimates}{' '}
              {t('for this make and model.')}
            </p>
            <ul className="flex flex-col divide-y divide-border">
              {data.recommendations.map((r) => (
                <li key={r.sku} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-heading">{r.name}</span>
                    <span dir="ltr" translate="no" className="font-mono text-[11px] text-muted">{r.sku}</span>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] text-muted">
                    <span>{t('Used in')} {pct(r.serviceSupport)}</span>
                    <span>{r.inStock ? `${t('In stock:')} ${r.available}` : t('Out of stock')}</span>
                    {r.priceHalalas !== null ? <Money sar={r.priceHalalas / 100} /> : null}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Result>
    </Frame>
  )
}

/** The same recommender under the feature map's second name for it. */
export function SmartPartsRecommender() {
  return <SmartPartsRecommendations title="Smart Parts Recommender" />
}

/* ------------------------------------------------------------- assignment */

export function SmartAssignment() {
  const { t } = usePreferences()
  const [jobId, setJobId] = useState('')
  const query = useQuery({
    queryKey: ['ai', 'recommend', 'assignment', jobId],
    queryFn: () => aiApi!.recommendAssignment(jobId),
    enabled: aiApi !== null && jobId !== '',
  })
  return (
    <Frame icon="Users" title="Smart Assignment" subtitle="Technicians ranked by skill match and current load" picker={<JobPicker value={jobId} onChange={setJobId} />}>
      <Result query={query} kind="assignment" subjectRef={jobId} empty={(query.data?.ranking.length ?? 0) === 0}>
        {(data) => (
          <ol className="flex flex-col divide-y divide-border">
            {data.ranking.map((r, index) => (
              <li key={r.techId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm font-medium text-heading">
                  {index + 1}. {r.name}
                </span>
                <span className="flex flex-wrap items-center gap-4 text-[12px] text-muted">
                  <span>{r.specialtyMatch ? t('Specialty matches') : t('No specialty match')}</span>
                  <span>{t('Completed this service:')} {r.serviceHistory}</span>
                  <span>{t('Open jobs:')} {r.openJobs}</span>
                  <span dir="ltr" className="font-mono">{r.score.toFixed(2)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Result>
      <p className="text-[12px] text-muted">
        <Icon name="Info" size={12} className="me-1 inline text-salis-blue" />
        {t('This ranking does not assign anyone. Assign the job card yourself from the job, or with an automation rule.')}
      </p>
    </Frame>
  )
}

/* -------------------------------------------------------------- schedule */

export function AIScheduling() {
  const { t } = usePreferences()
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [duration, setDuration] = useState('60')
  const minutes = Math.min(600, Math.max(15, Number.parseInt(duration, 10) || 60))
  const query = useQuery({
    queryKey: ['ai', 'recommend', 'schedule', date, minutes],
    queryFn: () => aiApi!.recommendSchedule(date, minutes),
    enabled: aiApi !== null && /^\d{4}-\d{2}-\d{2}$/.test(date),
  })
  return (
    <Frame
      icon="CalendarClock"
      title="AI Scheduling"
      subtitle="The earliest free bay windows for a booking"
      picker={
        <>
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            {t('Date')}
            <Input inputSize="md" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-muted">
            {t('Duration (minutes)')}
            <Input inputSize="md" type="number" min={15} max={600} step={15} value={duration} onChange={(e) => setDuration(e.target.value)} className="w-[140px]" />
          </label>
        </>
      }
    >
      <Result query={query} kind="schedule" subjectRef={date} empty={(query.data?.slots.length ?? 0) === 0}>
        {(data) => (
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {data.slots.map((slot) => (
              <li key={`${slot.bay}-${slot.startMinute}`} className="flex flex-col gap-0.5 rounded-lg border border-border bg-inset p-3">
                <span dir="ltr" className="font-mono text-sm font-semibold text-heading">{slot.timeLabel}</span>
                <span className="text-[12px] text-body">{slot.bay}</span>
                <span className="text-[11px] text-muted">
                  {t('Technicians free:')} {slot.freeTechnicianIds.length}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Result>
    </Frame>
  )
}

/* ------------------------------------------------------------ maintenance */

export function PredictiveMaintenance() {
  const { t } = usePreferences()
  const [vehicleId, setVehicleId] = useState('')
  const query = useQuery({
    queryKey: ['ai', 'predict', 'maintenance', vehicleId],
    queryFn: () => aiApi!.predictMaintenance(vehicleId),
    enabled: aiApi !== null && vehicleId !== '',
  })
  const basisLabel = { vehicle: 'this vehicle’s own visit history', fleet: 'your fleet-wide average interval', none: 'no history' }
  return (
    <Frame icon="Gauge" title="Predictive Maintenance" subtitle="When a vehicle is next likely to need service" picker={<VehiclePicker value={vehicleId} onChange={setVehicleId} />}>
      <Result query={query} kind="maintenance" subjectRef={vehicleId} empty={!query.data?.predictedNext}>
        {(data) => (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] text-muted">{t('Predicted next service')}</span>
              <span dir="ltr" className="font-mono text-lg font-semibold text-heading">{data.predictedNext}</span>
              {data.window ? (
                <span dir="ltr" className="font-mono text-[11px] text-muted">
                  {data.window.earliest} – {data.window.latest}
                </span>
              ) : null}
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] text-muted">{t('Average interval')}</span>
              <span className="text-sm text-heading">
                {data.meanIntervalDays} {t('days')} (± {data.stddevDays})
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] text-muted">{t('Based on')}</span>
              <span className="text-sm text-heading">{t(basisLabel[data.basis])}</span>
              <span className="text-[11px] text-muted">{t('Visits on record:')} {data.visits}</span>
            </div>
          </div>
        )}
      </Result>
    </Frame>
  )
}

/* ------------------------------------------------------------ diagnostics */

export function PredictiveDiagnostics() {
  const { t } = usePreferences()
  const [vehicleId, setVehicleId] = useState('')
  const query = useQuery({
    queryKey: ['ai', 'predict', 'diagnostics', vehicleId],
    queryFn: () => aiApi!.predictDiagnostics(vehicleId),
    enabled: aiApi !== null && vehicleId !== '',
  })
  return (
    <Frame icon="Stethoscope" title="Predictive Diagnostics" subtitle="Fault codes this vehicle and its peers tend to show" picker={<VehiclePicker value={vehicleId} onChange={setVehicleId} />}>
      <Result
        query={query}
        kind="diagnostics"
        subjectRef={vehicleId}
        empty={(query.data?.likely.length ?? 0) === 0 && (query.data?.recurring.length ?? 0) === 0}
      >
        {(data) => (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="text-[13px] font-semibold text-heading">{t('Recurring on this vehicle')}</h3>
              {data.recurring.length === 0 ? <p className="text-[12px] text-muted">{t('No readings on record.')}</p> : null}
              {data.recurring.map((c) => (
                <div key={c.code} className="flex items-center justify-between text-[12px]">
                  <span dir="ltr" translate="no" className="font-mono text-heading">{c.code}</span>
                  <span className="text-muted">
                    {t('Reads:')} {c.reads} · {t('Returned after clearing:')} {c.recurrences}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-[13px] font-semibold text-heading">
                {t('Likely, from')} {data.peerVehicles} {t('similar vehicles')}
              </h3>
              {data.likely.map((c) => (
                <div key={c.code} className="flex items-center justify-between text-[12px]">
                  <span dir="ltr" translate="no" className="font-mono text-heading">{c.code}</span>
                  <span className="text-muted">{pct(c.probability)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Result>
    </Frame>
  )
}

/* -------------------------------------------------------------- inventory */

export function SmartInventoryForecasting() {
  const { t } = usePreferences()
  const query = useQuery({
    queryKey: ['ai', 'predict', 'inventory'],
    queryFn: () => aiApi!.forecastInventory(),
    enabled: aiApi !== null,
  })
  const rows = query.data?.rows ?? []
  const shown = rows.filter((r) => r.belowReorderPoint || r.meanDailyUsage > 0).slice(0, 50)
  return (
    <Frame icon="Warehouse" title="Smart Inventory Forecasting" subtitle="Consumption, days of cover and suggested reorder quantities">
      <Result query={query} kind="inventory" empty={shown.length === 0}>
        {(data) => (
          <>
            <p className="text-[12px] text-muted">
              {t('Last')} {data.windowDays} {t('days of stock issues, lead time')} {data.leadTimeDays} {t('days, 95% service level.')}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1.5 text-start font-medium">{t('Part')}</th>
                    <th className="py-1.5 text-end font-medium">{t('Available')}</th>
                    <th className="py-1.5 text-end font-medium">{t('Per day')}</th>
                    <th className="py-1.5 text-end font-medium">{t('Days of cover')}</th>
                    <th className="py-1.5 text-end font-medium">{t('Reorder point')}</th>
                    <th className="py-1.5 text-end font-medium">{t('Suggested order')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {shown.map((r) => (
                    <tr key={r.partId} className={r.belowReorderPoint ? 'text-heading' : 'text-body'}>
                      <td className="py-1.5">
                        {r.name} <span dir="ltr" translate="no" className="font-mono text-muted">{r.sku}</span>
                      </td>
                      <td className="py-1.5 text-end font-mono">{r.available}</td>
                      <td className="py-1.5 text-end font-mono">{r.meanDailyUsage}</td>
                      <td className="py-1.5 text-end font-mono">{r.daysOfCover ?? '—'}</td>
                      <td className="py-1.5 text-end font-mono">{r.reorderPoint}</td>
                      <td className="py-1.5 text-end font-mono font-semibold">{r.suggestedOrderQty || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Result>
    </Frame>
  )
}
