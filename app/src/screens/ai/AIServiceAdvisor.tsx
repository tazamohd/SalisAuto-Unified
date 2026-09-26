import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { aiPlatform } from '@/data/repository'
import { useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { DecisionNote, IsoDate, Pill, formatHalalas } from '../compliance/shared'
import { AiPage, MockBadge, NoApiNote, NotConfiguredResult, ProviderNotice } from './ai-shared'
import { isNotConfigured, useAiStatus, useServiceAdvisorContext } from './useAi'

/** AI Service Advisor (BLK-013 wave 2, pack AI).
 *
 *  Was an honest GapCard. Two things, kept visibly apart:
 *
 *  1. **What is recorded** about a vehicle — its job history, the work its
 *     owner declined and where that stands, and when its next service is due
 *     (its last recorded service plus the organization's interval, D-050; with
 *     either missing there is no due date). `GET /ai/service-advisor/vehicles/:id`.
 *     This needs no model and is shown whatever the provider state.
 *  2. **An AI recommendation** from that record — `POST …/recommend`, through
 *     the provider seam. With no provider the server refuses (503) and the
 *     card says so; nothing is recommended, and nothing is stored either way. */
export function AIServiceAdvisor() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const status = useAiStatus()
  const [search, setSearch] = useState('')
  const [vehicleId, setVehicleId] = useState<string | undefined>(undefined)
  const vehicles = useCollection('vehicles', { q: search.trim() || undefined, pageSize: 20, sort: 'plate:asc' })
  const context = useServiceAdvisorContext(vehicleId)
  const [output, setOutput] = useState<{ text: string; mock: boolean } | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  const ask = async () => {
    if (!aiPlatform || !vehicleId) return
    setAsking(true)
    setOutput(null)
    setRefusal(null)
    try {
      const result = await aiPlatform.recommend(vehicleId)
      setOutput({ text: result.recommendation, mock: result.mock })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      if (isNotConfigured(cause)) setRefusal(message)
      else toast.show({ title: t('Could not request a recommendation'), description: message, error: true })
    } finally {
      setAsking(false)
    }
  }

  const picker = (
    <Card className="flex flex-col gap-3 p-4">
      <label className="flex flex-col gap-1">
        <span className="text-[12px] font-medium text-muted">{t('Find a vehicle')}</span>
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Plate, make or owner')}
          aria-label={t('Search vehicles')}
          inputSize="sm"
        />
      </label>
      {vehicles.isError ? (
        <ErrorState description={vehicles.error?.message} onRetry={() => void vehicles.refetch()} />
      ) : vehicles.isLoading ? (
        <Loading inline />
      ) : (vehicles.data ?? []).length === 0 ? (
        <p className="text-[12.5px] text-muted">{t('No vehicles match.')}</p>
      ) : (
        <ul className="flex max-h-[360px] flex-col gap-1 overflow-y-auto">
          {(vehicles.data ?? []).map((v) => (
            <li key={v._id ?? v.plate}>
              <button
                type="button"
                onClick={() => { setVehicleId(v._id ?? v.plate); setOutput(null); setRefusal(null) }}
                aria-current={vehicleId === (v._id ?? v.plate) ? 'true' : undefined}
                className={`w-full rounded-lg px-2.5 py-2 text-start text-[13px] focus-visible:ring-2 focus-visible:ring-salis-blue ${
                  vehicleId === (v._id ?? v.plate) ? 'bg-tint-blue text-heading' : 'text-body hover:bg-inset'
                }`}
              >
                <span dir="ltr" className="font-mono font-semibold">{v.plate}</span>{' '}
                <span className="text-muted">{v.make}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  const c = context.data
  const recorded = !vehicleId ? (
    <Card className="p-4">
      <EmptyState icon="Car" title={t('Choose a vehicle')} description={t('Its recorded history is shown here.')} />
    </Card>
  ) : context.isLoading ? (
    <Card className="p-4"><Loading /></Card>
  ) : context.isError ? (
    <Card className="p-4"><ErrorState description={context.error?.message} onRetry={() => void context.refetch()} /></Card>
  ) : c ? (
    <Card className="flex flex-col gap-4 p-4" data-testid="service-advisor-recorded">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="ClipboardList" size={16} className="text-salis-blue" />
        <h2 className="text-[15px] font-semibold text-heading">{t('Recorded history')}</h2>
        <Pill tone="blue">{t('From records — no AI')}</Pill>
      </div>
      <p className="text-[13px] text-body">
        <span dir="ltr" className="font-mono font-semibold">{c.vehicle.plate}</span> · {c.vehicle.makeModel}
        {c.vehicle.ownerName ? ` · ${c.vehicle.ownerName}` : ''}
      </p>

      <section className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-heading">{t('Service due')}</h3>
        {!c.serviceDue.intervalConfigured ? (
          <DecisionNote decision={c.serviceDue.decision}>
            {t('The service interval is not configured, so no due date is derived.')}
          </DecisionNote>
        ) : !c.serviceDue.lastServiceRecorded ? (
          <p className="text-[13px] text-muted">{t('No service is recorded for this vehicle, so no due date can be derived.')}</p>
        ) : (
          <p className="flex flex-wrap items-center gap-2 text-[13px]">
            {t('Next service due')} <IsoDate value={c.serviceDue.dueDate} />
            {c.serviceDue.overdue ? <Pill tone="orange">{t('Overdue')}</Pill> : null}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-heading">{t('Declined work')}</h3>
        {c.declined.length === 0 ? (
          <p className="text-[13px] text-muted">{t('Nothing declined on record.')}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {c.declined.map((d, i) => (
              <li key={`${d.declinedAt}-${i}`} className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="text-body">{d.description}</span>
                <span className="text-muted">{formatHalalas(d.valueHalalas)}</span>
                <Pill tone={d.safetySeverity === 'urgent' ? 'orange' : 'neutral'}>{d.safetySeverity}</Pill>
                <Pill tone="neutral">{d.status}</Pill>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-heading">{t('Job history')}</h3>
        {c.jobs.length === 0 ? (
          <p className="text-[13px] text-muted">{t('No job cards on record for this vehicle.')}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {c.jobs.map((j) => (
              <li key={j.code} className="flex flex-wrap items-center gap-2 text-[13px]">
                <span dir="ltr" className="font-mono">{j.code}</span>
                <IsoDate value={j.createdAt} />
                <span className="text-body">{j.service}</span>
                <Pill tone="neutral">{j.stage}</Pill>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  ) : null

  const ai = (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="Sparkles" size={16} className="text-salis-blue" />
        <h2 className="text-[15px] font-semibold text-heading">{t('AI recommendation')}</h2>
      </div>
      <ProviderNotice status={status.data} capability="A recommendation" />
      {can('ai', 'c') ? (
        <div>
          <Button size="sm" disabled={!vehicleId || asking || !aiPlatform} onClick={() => void ask()}>
            <Icon name="Send" size={14} />
            {asking ? t('Asking...') : t('Ask for a recommendation')}
          </Button>
        </div>
      ) : (
        <p className="text-[12.5px] text-muted">{t('Your role can read the record but not request a recommendation.')}</p>
      )}
      {refusal ? <NotConfiguredResult message={refusal} /> : null}
      {output ? (
        <div className="flex flex-col gap-1 rounded-lg border border-border px-3 py-2 text-[13px]">
          <p className="whitespace-pre-wrap text-body">{output.text}</p>
          {output.mock ? <MockBadge /> : null}
        </div>
      ) : null}
    </Card>
  )

  return (
    <AiPage icon="UserCog" title="AI Service Advisor" subtitle={t('Recorded service history, and AI advice when a provider is configured')}>
      {!aiPlatform ? <NoApiNote endpoint="ai/service-advisor/vehicles/:id" /> : null}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        {picker}
        <div className="flex min-w-0 flex-col gap-4">
          {recorded}
          {ai}
        </div>
      </div>
    </AiPage>
  )
}
