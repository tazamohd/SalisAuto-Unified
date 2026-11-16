import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ListPageHeader } from '@/components/shell/ListPage'
import { StatRow } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Money, formatSar, parseSar } from '@/components/ui/Money'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { LeadFormModal } from './LeadFormModal'
import { OpportunityFormModal } from './OpportunityFormModal'
import { STAGE_TONE, Tone } from './shared'

// ── Lead pipeline ───────────────────────────────────────────────────────────
type Lead = RowOf<'leads'>

const PIPELINE_STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const

/** Kanban pipeline.
 *
 *  The design rendered a flat list; a pipeline's whole value is seeing where
 *  value is stuck, so this columns by stage and totals each column. */
export function LeadPipeline() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data: leads = [], isLoading, isError, error, refetch } = useCollection('leads')
  const [creating, setCreating] = useState(false)

  const byStage = useMemo(() => {
    const map = new Map<string, Lead[]>()
    for (const stage of PIPELINE_STAGES) map.set(stage, [])
    for (const lead of leads) map.get(lead.stage)?.push(lead)
    return map
  }, [leads])

  /* `value` is the server's display string ("SAR 12,500"); a row that has not
   * been through the server — the optimistic frame of a create, which carries
   * only the submitted fields — has none, and `parseSar(undefined)` crashed
   * the screen before the toast could show (SAL-02). `?? ''` reads as SAR 0
   * for that one frame; every value in this file takes the same guard. */
  const openValue = useMemo(
    () =>
      leads
        .filter((l) => l.stage !== 'won' && l.stage !== 'lost')
        .reduce((sum, l) => sum + parseSar(l.value ?? ''), 0),
    [leads]
  )
  const wonValue = useMemo(
    () => leads.filter((l) => l.stage === 'won').reduce((sum, l) => sum + parseSar(l.value ?? ''), 0),
    [leads]
  )

  if (isLoading) return <Loading label="Loading pipeline..." />
  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const pipelineStats = (
    <StatRow
      stats={[
        { label: 'Open Pipeline', value: formatSar(openValue), caption: 'Not yet closed', highlight: true },
        { label: 'Won', value: formatSar(wonValue), caption: 'Closed won', tone: 'info' },
        { label: 'Leads', value: leads.length, caption: 'All stages' },
        {
          label: 'Win Rate',
          value: leads.length
            ? `${Math.round((byStage.get('won')!.length / leads.length) * 100)}%`
            : '0%',
          caption: 'Won / total',
        },
      ]}
    />
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="GitBranch"
          title={t('Lead Pipeline')}
          actions={
            can('crm', 'c') ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={16} />
                {t('New Lead')}
              </Button>
            ) : null
          }
        />
        {pipelineStats}
        <LeadFormModal open={creating} onClose={() => setCreating(false)} />
        <div className="flex flex-col gap-4">
          {PIPELINE_STAGES.map((stage) => {
            const column = byStage.get(stage) ?? []
            const total = column.reduce((sum, l) => sum + parseSar(l.value ?? ''), 0)
            return (
              <Card key={stage} className="flex flex-col gap-3 rounded-lg p-4">
                <div className="flex items-center justify-between gap-2">
                  <Tone value={stage} palette={STAGE_TONE} />
                  <span className="font-mono text-[11px] text-muted" dir="ltr">
                    {column.length} · {formatSar(total)}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  {column.length === 0 ? (
                    <p className="py-3 text-center text-xs text-muted">{t('Nothing here yet')}</p>
                  ) : (
                    column.map((lead) => (
                      <button
                        key={lead.name}
                        type="button"
                        onClick={() => navigate(`/lead-detail?name=${encodeURIComponent(lead.name)}`)}
                        className="flex cursor-pointer flex-col gap-1 rounded-lg border border-border bg-inset p-3 text-start transition-colors hover:border-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                      >
                        <span className="text-[13px] font-semibold text-heading">{lead.name}</span>
                        <span className="text-[11px] text-muted">{lead.company}</span>
                        <span className="mt-1 flex items-center justify-between gap-2">
                          <Money sar={parseSar(lead.value ?? '')} className="text-xs font-semibold text-heading" />
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                            <Icon name="Gauge" size={11} />
                            <span className="font-mono" dir="ltr">
                              {lead.score}
                            </span>
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Lead Pipeline')}
        subtitle={t('CRM')}
        actions={
          can('crm', 'c') ? (
            <Button size="md" onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('New Lead')}
            </Button>
          ) : null
        }
      />

      {pipelineStats}
      <LeadFormModal open={creating} onClose={() => setCreating(false)} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PIPELINE_STAGES.map((stage) => {
          const column = byStage.get(stage) ?? []
          const total = column.reduce((sum, l) => sum + parseSar(l.value ?? ''), 0)
          return (
            <Card key={stage} className="flex flex-col gap-3 rounded-lg p-4">
              <div className="flex items-center justify-between gap-2">
                <Tone value={stage} palette={STAGE_TONE} />
                <span className="font-mono text-[11px] text-muted" dir="ltr">
                  {column.length} · {formatSar(total)}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                {column.length === 0 ? (
                  <p className="py-3 text-center text-xs text-muted">{t('Nothing here yet')}</p>
                ) : (
                  column.map((lead) => (
                    <button
                      key={lead.name}
                      type="button"
                      onClick={() => navigate(`/lead-detail?name=${encodeURIComponent(lead.name)}`)}
                      className="flex cursor-pointer flex-col gap-1 rounded-lg border border-border bg-inset p-3 text-start transition-colors hover:border-salis-blue focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2"
                    >
                      <span className="text-[13px] font-semibold text-heading">{lead.name}</span>
                      <span className="text-[11px] text-muted">{lead.company}</span>
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <Money sar={parseSar(lead.value ?? '')} className="text-xs font-semibold text-heading" />
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                          <Icon name="Gauge" size={11} />
                          <span className="font-mono" dir="ltr">
                            {lead.score}
                          </span>
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </>
  )
}

// ── Opportunities ───────────────────────────────────────────────────────────
type Opportunity = RowOf<'opportunities'>

export function Opportunities() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: opportunities = [], isLoading, isError, error, refetch } = useCollection('opportunities')
  const [creating, setCreating] = useState(false)

  // Weighted pipeline: value × probability. The unweighted total flatters the
  // forecast, which is what a sales review actually argues about.
  const weighted = useMemo(
    () =>
      opportunities.reduce(
        (sum, o) => sum + parseSar(o.value ?? '') * (parseInt(o.prob, 10) / 100),
        0
      ),
    [opportunities]
  )
  const gross = useMemo(
    () => opportunities.reduce((sum, o) => sum + parseSar(o.value ?? ''), 0),
    [opportunities]
  )

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Opportunity>[] = [
    { header: 'Name', cell: (o) => t(o.name) },
    { header: 'Company', cell: (o) => o.company },
    { header: 'Value', cell: (o) => <Money sar={parseSar(o.value ?? '')} className="font-semibold" /> },
    { header: 'Stage', cell: (o) => <Tone value={o.stage.toLowerCase()} palette={STAGE_TONE} label={o.stage} /> },
    { header: 'Probability', cell: (o) => <span className="font-mono text-[13px]" dir="ltr">{o.prob}</span> },
    {
      header: 'Weighted',
      cell: (o) => (
        <Money sar={parseSar(o.value ?? '') * (parseInt(o.prob, 10) / 100)} className="text-muted" />
      ),
    },
    { header: 'Close Date', cell: (o) => o.close },
    { header: 'Owner', cell: (o) => o.owner },
  ]

  const oppStats = (
    <StatRow
      stats={[
        { label: 'Gross Pipeline', value: formatSar(gross), caption: 'Unweighted', highlight: true },
        { label: 'Weighted Forecast', value: formatSar(weighted), caption: 'Value × probability', tone: 'info' },
        { label: 'Opportunities', value: opportunities.length, caption: 'Open' },
        {
          label: 'Average Deal',
          value: opportunities.length ? formatSar(gross / opportunities.length) : formatSar(0),
          caption: 'Gross / count',
        },
      ]}
    />
  )

  if (isMobile) {
    return (
      <>
        <MobilePageHeader
          icon="Target"
          title={t('Opportunities')}
          actions={
            can('crm', 'c') ? (
              <Button size="md" onClick={() => setCreating(true)}>
                <Icon name="Plus" size={16} />
                {t('New Opportunity')}
              </Button>
            ) : null
          }
        />
        {oppStats}
        <OpportunityFormModal open={creating} onClose={() => setCreating(false)} />
        <DataTable
          caption="Sales opportunities"
          columns={columns}
          rows={opportunities}
          rowKey={(o) => o.name}
          loading={isLoading}
          mobileCard={(o) => (
            <>
              <MobileCardHeader
                title={t(o.name)}
                trailing={<Tone value={o.stage.toLowerCase()} palette={STAGE_TONE} label={o.stage} />}
              />
              <MobileCardRow>{o.company}</MobileCardRow>
              <MobileCardRow label={t('Value')}>
                <Money sar={parseSar(o.value ?? '')} className="font-semibold text-heading" />
              </MobileCardRow>
              <MobileCardRow label={t('Probability')}>{o.prob}</MobileCardRow>
              <MobileCardRow label={t('Close Date')}>{o.close}</MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Target" title={t('No opportunities yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('Opportunities')}
        subtitle={t('CRM')}
        actions={
          can('crm', 'c') ? (
            <Button size="md" onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('New Opportunity')}
            </Button>
          ) : null
        }
      />
      {oppStats}
      <OpportunityFormModal open={creating} onClose={() => setCreating(false)} />
      <DataTable
        caption="Sales opportunities"
        columns={columns}
        rows={opportunities}
        rowKey={(o) => o.name}
        loading={isLoading}
        mobileCard={(o) => (
          <>
            <MobileCardHeader
              title={t(o.name)}
              trailing={<Tone value={o.stage.toLowerCase()} palette={STAGE_TONE} label={o.stage} />}
            />
            <MobileCardRow>{o.company}</MobileCardRow>
            <MobileCardRow label={t('Value')}>
              <Money sar={parseSar(o.value ?? '')} className="font-semibold text-heading" />
            </MobileCardRow>
            <MobileCardRow label={t('Probability')}>{o.prob}</MobileCardRow>
            <MobileCardRow label={t('Close Date')}>{o.close}</MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Target" title={t('No opportunities yet')} />}
      />
    </>
  )
}
