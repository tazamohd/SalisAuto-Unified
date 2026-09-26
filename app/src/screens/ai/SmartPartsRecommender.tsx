import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { usePreferences } from '@/providers/PreferencesProvider'
import { predictiveApi, type JobPartsRecommendations, type RecommendationReason } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { LiveOnlyNotice } from '@/screens/portals/purchase/insights'
import { MethodNote, Num, PredictivePage, SERVICE_LABELS, SettingsPanel, pct } from './predictive-kit'

/** Smart Parts Recommender (BLK-013 wave 2, pack AJ; feature-map 057).
 *  Rendered the kit's all-zero tiles.
 *
 *  Pick a job card; `GET /predictive/parts-recommendations/:jobId` lists
 *  parts that past invoices say go with it — parts that co-occurred with the
 *  parts already on the job's estimates and invoices, and parts invoiced for
 *  the same make/model or the same service — each with the counts it rests
 *  on. The job's own invoices are never cited as evidence for itself. Adding a
 *  part stays on the estimate, done by a person; there is no "accepted" count
 *  because nothing records one, so the design's accuracy tiles are dropped. */
type Suggestion = JobPartsRecommendations['suggestions'][number]

export function SmartPartsRecommender() {
  const { t } = usePreferences()
  const [search, setSearch] = useState('')
  const [jobId, setJobId] = useState('')
  const jobs = useCollection('jobs', { q: search || undefined, pageSize: 50 })
  const recommendations = useQuery({
    queryKey: ['predictive', 'parts-recommendations', jobId],
    queryFn: () => predictiveApi!.jobPartsRecommendations(jobId),
    enabled: predictiveApi !== null && jobId !== '',
  })

  const page = (children: ReactNode) => (
    <PredictivePage icon="Lightbulb" title="Smart Parts Recommender" subtitle="Parts past invoices suggest for a job">
      {children}
    </PredictivePage>
  )
  if (predictiveApi === null) return page(<LiveOnlyNotice endpoint="predictive/parts-recommendations/:id" />)

  const reasonText = (reason: RecommendationReason): ReactNode => {
    if (reason.kind === 'co_occurrence') {
      return (
        <>
          {t('With')} <span dir="ltr" className="font-mono">{reason.with}</span> {t('on')} <Num>{reason.support}</Num> {t('of')}{' '}
          <Num>{reason.baseCount}</Num> {t('invoices')} (<Num>{pct(reason.confidenceBps)}</Num>)
        </>
      )
    }
    const segment = reason.kind === 'service' ? t(SERVICE_LABELS[reason.segment] ?? reason.segment) : reason.segment
    return (
      <>
        {reason.kind === 'service' ? t('Service') : t('Make & model')} {segment}: <Num>{reason.support}</Num> {t('of')}{' '}
        <Num>{reason.baseCount}</Num> {t('invoices')} (<Num>{pct(reason.confidenceBps)}</Num>)
      </>
    )
  }

  const columns: Column<Suggestion>[] = [
    { header: 'Part', cell: (s) => s.name },
    { header: 'SKU', cell: (s) => s.sku, code: true },
    {
      header: 'Why',
      cell: (s) => (
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-[12.5px]">
          {s.reasons.map((r, i) => (
            <li key={i}>{reasonText(r)}</li>
          ))}
        </ul>
      ),
    },
    { header: 'Available', cell: (s) => (s.available === null ? <span className="text-muted">{t('Not stocked')}</span> : <Num>{s.available}</Num>) },
  ]

  const data = recommendations.data
  return page(
    <>
      <MethodNote>
        {t('Parts that co-occurred on past invoices with the parts already on this job, and parts invoiced for the same make/model or the same service, at or above the configured minimum support and confidence. Every suggestion shows the counts it rests on; nothing is added to the job automatically.')}
      </MethodNote>

      <Card className="flex flex-wrap items-end gap-3 p-4">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Find a job card')}</span>
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Code, customer or vehicle')}
            aria-label={t('Find a job card')}
            className="w-56"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{t('Job card')}</span>
          <Select value={jobId} onChange={(event) => setJobId(event.target.value)} aria-label={t('Job card')} className="min-w-64">
            <option value="">{t('Choose a job card…')}</option>
            {(jobs.data ?? []).map((job) => (
              <option key={job.id} value={job.id}>
                {job.id} · {job.veh} · {t(SERVICE_LABELS[job.svc] ?? job.svc)}
              </option>
            ))}
          </Select>
        </label>
      </Card>

      {jobs.isError ? <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} /> : null}

      {jobId === '' ? (
        <EmptyState icon="ClipboardList" title={t('Choose a job card to see suggested parts')} />
      ) : recommendations.isError ? (
        <ErrorState description={recommendations.error?.message} onRetry={() => void recommendations.refetch()} />
      ) : recommendations.isLoading || !data ? (
        <Loading />
      ) : (
        <>
          <SettingsPanel
            title="Recommendation thresholds"
            refresh={['predictive']}
            specs={[
              { setting: data.settings.minSupport, label: 'Minimum support (invoices)', module: 'inventory', kind: 'number', min: 1, max: 1_000_000 },
              { setting: data.settings.minConfidence, label: 'Minimum confidence (basis points, 5000 = 50%)', module: 'inventory', kind: 'number', min: 0, max: 10_000 },
            ]}
          />
          <Card className="p-4 text-[13px]">
            <p className="m-0">
              <span className="font-semibold text-heading">
                <span dir="ltr" className="font-mono">{data.job.code}</span> · {data.job.vehicleLabel}
              </span>{' '}
              · {t(SERVICE_LABELS[data.job.service] ?? data.job.service)}
              {data.job.makeModel ? null : <span className="text-muted"> · {t('No vehicle record linked, so make/model patterns are not used')}</span>}
            </p>
            <p className="mb-0 mt-1 text-muted">
              {t('Parts already on the job:')}{' '}
              {data.job.partsOnJob.length === 0
                ? t('none')
                : data.job.partsOnJob.map((p) => (typeof p === 'string' ? p : `${p.name} (${p.sku})`)).join(', ')}
              {data.configured ? (
                <>
                  {' '}· {t('Invoices read:')} <Num>{data.baskets}</Num>
                </>
              ) : null}
            </p>
          </Card>
          {!data.configured ? (
            <EmptyState icon="Lightbulb" title={t('Nothing is recommended until both thresholds are configured')} />
          ) : (
            <DataTable
              caption="Suggested parts"
              columns={columns}
              rows={data.suggestions}
              rowKey={(s) => s.sku}
              empty={<EmptyState icon="Lightbulb" title={t('No part meets the thresholds for this job')} />}
              mobileCard={(s) => (
                <>
                  <MobileCardHeader title={s.name} />
                  <MobileCardRow label={t('SKU')}>{s.sku}</MobileCardRow>
                  <MobileCardRow label={t('Why')}>{reasonText(s.reasons[0] as RecommendationReason)}</MobileCardRow>
                </>
              )}
            />
          )}
        </>
      )}
    </>,
  )
}
