import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { aiPlatform } from '@/data/repository'
import type { DamageContext } from '@/data/ai-types'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { IsoDate, Pill, type Tone } from '../compliance/shared'
import { AiPage, MockBadge, NoApiNote, NotConfiguredResult, ProviderNotice } from './ai-shared'
import { isNotConfigured, useAiStatus, useDamageContext } from './useAi'

/** Smart Damage Assessment (BLK-013 wave 2, pack AI).
 *
 *  Was an honest GapCard. What is recorded is shown: a job card's inspection
 *  findings (category, item, the severity the technician recorded, the note
 *  for the customer) and how many photos and videos back each one —
 *  `GET /ai/damage/jobs/:id`. An *automatic* assessment of that evidence needs
 *  a vision model; `POST …/assess` goes through the provider seam, and with no
 *  provider it is refused (503) and the card says so. No severity or cost is
 *  ever estimated here. */
type Finding = DamageContext['findings'][number]

const SEVERITY_TONE: Record<string, Tone> = { ok: 'blue', monitor: 'bright', attention: 'orange', urgent: 'orange' }

export function SmartDamageAssessment() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const status = useAiStatus()
  const [search, setSearch] = useState('')
  const [jobId, setJobId] = useState<string | undefined>(undefined)
  const jobs = useCollection('jobs', { q: search.trim() || undefined, pageSize: 20, sort: 'createdAt:desc' })
  const context = useDamageContext(jobId)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [output, setOutput] = useState<{ text: string; mock: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const assess = async () => {
    if (!aiPlatform || !jobId) return
    setBusy(true)
    setRefusal(null)
    setOutput(null)
    try {
      const result = await aiPlatform.assessDamage(jobId)
      setOutput({ text: result.assessment, mock: result.mock })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      if (isNotConfigured(cause)) setRefusal(message)
      else toast.show({ title: t('Could not request an assessment'), description: message, error: true })
    } finally {
      setBusy(false)
    }
  }

  const columns: Column<Finding>[] = [
    { header: 'Category', cell: (f) => f.category },
    { header: 'Item', cell: (f) => f.item },
    { header: 'Severity', cell: (f) => <Pill tone={SEVERITY_TONE[f.severity] ?? 'neutral'}>{f.severity}</Pill> },
    { header: 'Customer Note', cell: (f) => f.customerNote || <span className="text-muted">—</span> },
    { header: 'Photos', cell: (f) => f.photos },
    { header: 'Videos', cell: (f) => f.videos },
    { header: 'Recorded', cell: (f) => <IsoDate value={f.createdAt} /> },
  ]

  const c = context.data
  return (
    <AiPage icon="ScanSearch" title="Smart Damage Assessment" subtitle={t('Recorded inspection findings, and automatic assessment when a vision model is configured')}>
      {!aiPlatform ? <NoApiNote endpoint="ai/damage/jobs/:id" /> : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="flex flex-col gap-3 p-4">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-muted">{t('Find a job card')}</span>
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Job code, customer or vehicle')}
              aria-label={t('Search job cards')}
              inputSize="sm"
            />
          </label>
          {jobs.isError ? (
            <ErrorState description={jobs.error?.message} onRetry={() => void jobs.refetch()} />
          ) : jobs.isLoading ? (
            <Loading inline />
          ) : (jobs.data ?? []).length === 0 ? (
            <p className="text-[12.5px] text-muted">{t('No job cards match.')}</p>
          ) : (
            <ul className="flex max-h-[360px] flex-col gap-1 overflow-y-auto">
              {(jobs.data ?? []).map((j) => (
                <li key={j._id ?? j.id}>
                  <button
                    type="button"
                    onClick={() => { setJobId(j._id ?? j.id); setRefusal(null); setOutput(null) }}
                    aria-current={jobId === (j._id ?? j.id) ? 'true' : undefined}
                    className={`w-full rounded-lg px-2.5 py-2 text-start text-[13px] focus-visible:ring-2 focus-visible:ring-salis-blue ${
                      jobId === (j._id ?? j.id) ? 'bg-tint-blue text-heading' : 'text-body hover:bg-inset'
                    }`}
                  >
                    <span dir="ltr" className="font-mono font-semibold">{j.id}</span>{' '}
                    <span className="text-muted">{j.veh}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          {!jobId ? (
            <Card className="p-4">
              <EmptyState icon="Camera" title={t('Choose a job card')} description={t('Its recorded inspection findings are shown here.')} />
            </Card>
          ) : context.isLoading ? (
            <Card className="p-4"><Loading /></Card>
          ) : context.isError ? (
            <Card className="p-4"><ErrorState description={context.error?.message} onRetry={() => void context.refetch()} /></Card>
          ) : c ? (
            <Card className="flex flex-col gap-3 p-4" data-testid="damage-recorded">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold text-heading">{t('Recorded findings')}</h2>
                <Pill tone="blue">{t('From records — no AI')}</Pill>
              </div>
              <p className="text-[13px] text-body">
                <span dir="ltr" className="font-mono font-semibold">{c.job.code}</span> · {c.job.vehicleLabel} · {c.job.customerName}
              </p>
              <DataTable
                caption="Inspection findings"
                columns={columns}
                rows={c.findings}
                rowKey={(f) => f._id}
                empty={
                  <EmptyState icon="ClipboardCheck" title={t('No findings recorded')} description={t('Record findings and photos in the job’s inspection.')} />
                }
              />
            </Card>
          ) : null}

          <Card className="flex flex-col gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Icon name="Sparkles" size={16} className="text-salis-blue" />
              <h2 className="text-[15px] font-semibold text-heading">{t('Automatic assessment')}</h2>
            </div>
            <ProviderNotice status={status.data} capability="Automatic damage assessment (it needs a vision model)" />
            {can('ai', 'c') ? (
              <div>
                <Button size="sm" disabled={!jobId || busy || !aiPlatform} onClick={() => void assess()}>
                  <Icon name="ScanSearch" size={14} />
                  {busy ? t('Assessing...') : t('Assess the recorded evidence')}
                </Button>
              </div>
            ) : (
              <p className="text-[12.5px] text-muted">{t('Your role can read the findings but not request an assessment.')}</p>
            )}
            {refusal ? <NotConfiguredResult message={refusal} /> : null}
            {output ? (
              <div className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2 text-[13px]">
                <p className="whitespace-pre-wrap text-body">{output.text}</p>
                {output.mock ? <MockBadge /> : null}
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </AiPage>
  )
}
