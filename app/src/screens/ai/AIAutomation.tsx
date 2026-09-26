import { Link } from 'react-router-dom'
import { StatRow, type Stat } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { aiPlatform } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { RunOutcome, When } from '../admin/AutomationRules'
import { TRIGGER_LABEL } from './automation-editor'
import { AiPage, NoApiNote } from './ai-shared'
import { useAutomationSummary } from './useAi'

/** AI Automation (BLK-013 wave 2, pack AI).
 *
 *  Was an honest GapCard. This is the overview of the automations the
 *  organization runs — `GET /ai/automation/summary`: how many rules are live,
 *  how the runs went, which events have live rules, and the latest runs. It is
 *  readable by everyone holding `ai:v`, because the automations create tasks
 *  and notifications for exactly those people (D-182); what a rule *does*
 *  (its conditions and steps) stays behind `aiadmin`, on Automation Rules.
 *
 *  Every figure is a count over records the engine wrote; nothing here is
 *  "AI" beyond the name — the engine runs rules, not a model. */
export function AIAutomation() {
  const { t } = usePreferences()
  const { can } = useSession()
  const summary = useAutomationSummary()

  if (!aiPlatform) {
    return (
      <AiPage icon="Workflow" title="AI Automation" subtitle={t('Automation rules and triggers')}>
        <NoApiNote endpoint="ai/automation/summary" />
      </AiPage>
    )
  }

  const s = summary.data
  const stats: Stat[] | null = s
    ? [
        { label: 'Live Rules', value: s.rules.enabled, caption: `${s.rules.total} ${t('rules in all')}`, highlight: true },
        { label: 'Runs', value: s.runs.total, caption: 'Recorded by the engine', tone: 'info' },
        { label: 'Succeeded', value: s.runs.succeeded, caption: 'Every step performed', tone: 'info' },
        { label: 'Failed', value: s.runs.failed, caption: 'Rolled back, reason recorded', tone: 'warning' },
      ]
    : null

  return (
    <AiPage
      icon="Workflow"
      title="AI Automation"
      subtitle={t('Automation rules and triggers')}
      actions={
        can('aiadmin', 'v') ? (
          <Link to="/automation-rules" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-[13px] text-heading hover:bg-inset">
            <Icon name="Zap" size={15} />
            {t('Manage rules')}
          </Link>
        ) : null
      }
    >
      {summary.isLoading ? (
        <Card className="p-4"><Loading /></Card>
      ) : summary.isError ? (
        <Card className="p-4"><ErrorState description={summary.error?.message} onRetry={() => void summary.refetch()} /></Card>
      ) : s ? (
        <>
          {stats ? <StatRow stats={stats} /> : null}
          <p className="text-[12.5px] text-muted">
            {t('The engine runs written rules, not a model. Last run:')} <When iso={s.runs.lastRunAt} />
          </p>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[320px_1fr]">
            <Card className="flex flex-col gap-2 p-4">
              <h2 className="text-[15px] font-semibold text-heading">{t('Live rules by event')}</h2>
              {s.rules.enabledByTrigger.length === 0 ? (
                <p className="text-[13px] text-muted">{t('No rule is live.')}</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {s.rules.enabledByTrigger.map((r) => (
                    <li key={r.trigger} className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="text-body">{t(TRIGGER_LABEL[r.trigger as keyof typeof TRIGGER_LABEL] ?? r.trigger)}</span>
                      <span className="font-semibold text-heading">{r.rules}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-[12px] text-muted">
                {`${s.rules.draft} ${t('draft')} · ${s.rules.disabled} ${t('paused')} · ${s.rules.archived} ${t('archived')}`}
              </p>
            </Card>
            <Card className="flex flex-col gap-2 p-4" data-testid="automation-recent-runs">
              <h2 className="text-[15px] font-semibold text-heading">{t('Latest runs')}</h2>
              {s.recent.length === 0 ? (
                <EmptyState icon="History" title={t('No runs yet')} description={t('A run is recorded each time an enabled rule matches an event.')} />
              ) : (
                <ul className="flex flex-col divide-y divide-border">
                  {s.recent.map((r) => (
                    <li key={r._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-[13px]">
                      <When iso={r.ranAt} />
                      <span className="font-medium text-heading">{r.ruleName}</span>
                      {r.eventRef ? <span dir="ltr" className="font-mono text-muted">{r.eventRef}</span> : null}
                      <RunOutcome run={r} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </AiPage>
  )
}
