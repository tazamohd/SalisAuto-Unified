import { useMemo, useState } from 'react'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ListPageHeader } from '@/components/shell/ListPage'
import { FeatureHeader, Section, StatRow } from '@/components/shell/FeatureScreen'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { IntegrationStatusBadge, isIntegrationUsable } from '@/components/ui/IntegrationStatusBadge'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection, type RowOf } from '@/data/useCollection'
import { callCenterApi, isLive } from '@/data/repository'
import { FollowUps } from '@/screens/call-center/inbox/FollowUps'
import { CrmTaskFormModal } from './CrmTaskFormModal'
import { PRIORITY_TONE, STATUS_TONE, Tone } from './shared'

// ── CRM tasks ───────────────────────────────────────────────────────────────
type CrmTask = RowOf<'crmTasks'>

const TASK_ICON: Record<string, string> = {
  call: 'Phone',
  meeting: 'Users',
  document: 'FileText',
  task: 'CheckSquare',
}

export function CRMTasks() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const { data: tasks = [], isLoading, isError, error, refetch } = useCollection('crmTasks')
  const [status, setStatus] = useState<string>('all')
  const [creating, setCreating] = useState(false)

  const filtered = useMemo(
    () => (status === 'all' ? tasks : tasks.filter((task) => task.status === status)),
    [tasks, status]
  )

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  /* Calls that are owed a follow-up are work for the same person, so they are
   * listed with the tasks. The panel hides itself from a role without the
   * call log, and a demo build has no queue to read. */
  const followUps = callCenterApi !== null ? <FollowUps /> : null

  const columns: Column<CrmTask>[] = [
    {
      header: 'Task',
      cell: (task) => (
        <span className="flex items-center gap-2">
          <Icon name={TASK_ICON[task.type] ?? 'CheckSquare'} size={15} className="text-salis-blue" />
          {t(task.title)}
        </span>
      ),
    },
    { header: 'Assigned To', cell: (task) => task.assigned },
    { header: 'Due', cell: (task) => task.due },
    { header: 'Priority', cell: (task) => <Tone value={task.priority} palette={PRIORITY_TONE} /> },
    { header: 'Status', cell: (task) => <Tone value={task.status} palette={STATUS_TONE} /> },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="CheckSquare" title={t('CRM Tasks')} subtitle={t('CRM')} />
        {followUps}
        <ChipGroup label={t('Status')}>
          {(['all', 'todo', 'in_progress', 'done'] as const).map((option) => {
            const count = option === 'all' ? tasks.length : tasks.filter((x) => x.status === option).length
            return (
              <Chip
                key={option}
                label={`${t(option.replace(/_/g, ' '))} ${count}`}
                selected={status === option}
                onToggle={() => setStatus(option)}
              />
            )
          })}
        </ChipGroup>
        <DataTable
          caption="CRM tasks"
          columns={columns}
          rows={filtered}
          rowKey={(task) => task.title}
          loading={isLoading}
          mobileCard={(task) => (
            <>
              <MobileCardHeader title={t(task.title)} trailing={<Tone value={task.status} palette={STATUS_TONE} />} />
              <MobileCardRow label={t('Assigned To')}>{task.assigned}</MobileCardRow>
              <MobileCardRow label={t('Due')}>{t(task.due)}</MobileCardRow>
              <Tone value={task.priority} palette={PRIORITY_TONE} />
            </>
          )}
          empty={<EmptyState icon="CheckSquare" title={t('Nothing in this view')} />}
        />
      </>
    )
  }

  return (
    <>
      <ListPageHeader
        title={t('CRM Tasks')}
        subtitle={t('CRM')}
        actions={
          can('crm', 'c') ? (
            <Button size="md" onClick={() => setCreating(true)}>
              <Icon name="Plus" size={16} />
              {t('New Task')}
            </Button>
          ) : null
        }
      />
      <CrmTaskFormModal open={creating} onClose={() => setCreating(false)} />
      {followUps}

      <ChipGroup label={t('Status')}>
        {(['all', 'todo', 'in_progress', 'done'] as const).map((option) => {
          const count = option === 'all' ? tasks.length : tasks.filter((x) => x.status === option).length
          return (
            <Chip
              key={option}
              label={`${t(option.replace(/_/g, ' '))} ${count}`}
              selected={status === option}
              onToggle={() => setStatus(option)}
            />
          )
        })}
      </ChipGroup>

      <DataTable
        caption="CRM tasks"
        columns={columns}
        rows={filtered}
        rowKey={(task) => task.title}
        loading={isLoading}
        mobileCard={(task) => (
          <>
            <MobileCardHeader title={t(task.title)} trailing={<Tone value={task.status} palette={STATUS_TONE} />} />
            <MobileCardRow label={t('Assigned To')}>{task.assigned}</MobileCardRow>
            <MobileCardRow label={t('Due')}>{t(task.due)}</MobileCardRow>
            <Tone value={task.priority} palette={PRIORITY_TONE} />
          </>
        )}
        empty={<EmptyState icon="CheckSquare" title={t('Nothing in this view')} />}
      />
    </>
  )
}

// ── AI agents ───────────────────────────────────────────────────────────────
type Agent = RowOf<'aiAgents'>

export function AgentRegistry() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: agents = [], isLoading, isError, error, refetch } = useCollection('aiAgents')
  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Agent>[] = [
    {
      header: 'Agent',
      cell: (a) => (
        <span className="flex items-center gap-2">
          <Icon name={a.icon} size={15} className="text-salis-blue" />
          {t(a.name)}
        </span>
      ),
    },
    { header: 'Role', cell: (a) => t(a.role) },
    { header: 'Model', cell: (a) => <span className="font-mono text-xs">{a.model}</span> },
    { header: 'Tasks', cell: (a) => <span className="font-mono text-[13px]" dir="ltr">{a.tasks.toLocaleString('en-US')}</span> },
    { header: 'Success Rate', cell: (a) => <span className="font-mono text-[13px]" dir="ltr">{a.success}</span> },
    { header: 'Status', cell: (a) => <Tone value={a.status} palette={STATUS_TONE} /> },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Bot" title={t('Agent Registry')} />
        <DataTable
          caption="Deployed AI agents"
          columns={columns}
          rows={agents}
          rowKey={(a) => a.name}
          loading={isLoading}
          mobileCard={(a) => (
            <>
              <MobileCardHeader title={t(a.name)} trailing={<Tone value={a.status} palette={STATUS_TONE} />} />
              <MobileCardRow label={t('Role')}>{t(a.role)}</MobileCardRow>
              <MobileCardRow label={t('Model')}>
                <span className="font-mono text-xs">{a.model}</span>
              </MobileCardRow>
              <MobileCardRow label={t('Tasks')}>{a.tasks.toLocaleString('en-US')}</MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="Bot" title={t('No agents deployed')} />}
        />
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="Bot"
        title={t('Agent Registry')}
        subtitle={t('Deployed AI agents and their runtime status')}
      />
      <DataTable
        caption="Deployed AI agents"
        columns={columns}
        rows={agents}
        rowKey={(a) => a.name}
        loading={isLoading}
        mobileCard={(a) => (
          <>
            <MobileCardHeader title={t(a.name)} trailing={<Tone value={a.status} palette={STATUS_TONE} />} />
            <MobileCardRow label={t('Role')}>{t(a.role)}</MobileCardRow>
            <MobileCardRow label={t('Model')}>
              <span className="font-mono text-xs">{a.model}</span>
            </MobileCardRow>
            <MobileCardRow label={t('Tasks')}>{a.tasks.toLocaleString('en-US')}</MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="Bot" title={t('No agents deployed')} />}
      />
    </>
  )
}

export function AgentDashboard() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: agents = [], isError, error, refetch } = useCollection('aiAgents')

  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const active = agents.filter((a) => a.status === 'active')
  const totalTasks = agents.reduce((sum, a) => sum + a.tasks, 0)
  // `success` is a display string ("96%", or "—" for an agent with no runs
  // yet, e.g. a draft automation with 0 tasks). Averaging every row —
  // including the "—" ones, where `parseInt` returns NaN — poisoned the sum
  // and rendered "NaN%". Average only the agents that have a real rate, and
  // say so rather than showing NaN/Infinity when none do.
  const successRates = agents
    .map((a) => parseInt(a.success, 10))
    .filter((n) => Number.isFinite(n))
  const avgSuccess = successRates.length
    ? Math.round(successRates.reduce((sum, n) => sum + n, 0) / successRates.length)
    : null
  const avgSuccessLabel = avgSuccess === null ? t('No data') : `${avgSuccess}%`

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="LayoutDashboard" title={t('Agent Dashboard')} />
        <StatRow stats={[
          { label: 'Active Agents', value: active.length, caption: `${t('of')} ${agents.length}`, highlight: true },
          { label: 'Tasks Handled', value: totalTasks.toLocaleString('en-US'), caption: 'All time', tone: 'info' },
        ]} />
        <div className="flex flex-col gap-3">
          {agents.map((agent) => (
            <Card key={agent.name} className="flex flex-col gap-1.5 p-3">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="flex items-center gap-2 text-body">
                  <Icon name={agent.icon} size={14} className="text-salis-blue" />
                  {t(agent.name)}
                </span>
                <span className="font-mono text-heading" dir="ltr">{agent.tasks.toLocaleString('en-US')}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-inset">
                <div
                  className="h-full rounded-full bg-salis-gradient-r"
                  style={{ width: `${(agent.tasks / Math.max(...agents.map((a) => a.tasks), 1)) * 100}%` }}
                />
              </div>
            </Card>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="LayoutDashboard"
        title={t('Agent Dashboard')}
        subtitle={t('AI agent runtime and throughput')}
      />
      <StatRow
        stats={[
          { label: 'Active Agents', value: active.length, caption: `${t('of')} ${agents.length}`, highlight: true },
          { label: 'Tasks Handled', value: totalTasks.toLocaleString('en-US'), caption: 'All time', tone: 'info' },
          { label: 'Avg Success Rate', value: avgSuccessLabel, caption: 'Across agents' },
          {
            label: 'Paused',
            value: agents.filter((a) => a.status === 'paused').length,
            caption: 'Needs attention',
            tone: 'warning',
          },
        ]}
      />
      <Section title={t('Agents')} subtitle={t('Throughput by agent')}>
        <div className="flex flex-col gap-3">
          {agents.map((agent) => (
            <div key={agent.name} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="flex items-center gap-2 text-body">
                  <Icon name={agent.icon} size={14} className="text-salis-blue" />
                  {t(agent.name)}
                </span>
                <span className="font-mono text-heading" dir="ltr">
                  {agent.tasks.toLocaleString('en-US')}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-inset">
                <div
                  className="h-full rounded-full bg-salis-gradient-r"
                  style={{
                    width: `${(agent.tasks / Math.max(...agents.map((a) => a.tasks), 1)) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}

// ── Conversations ───────────────────────────────────────────────────────────
type Conversation = RowOf<'conversations'>

export function ConversationHistory() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { data: conversations = [], isLoading, isError, error, refetch } = useCollection('conversations')
  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  const columns: Column<Conversation>[] = [
    { header: 'Title', cell: (c) => t(c.title) },
    { header: 'User', cell: (c) => c.user },
    { header: 'Messages', cell: (c) => c.msgs },
    { header: 'Tokens', cell: (c) => <span className="font-mono text-[13px]" dir="ltr">{c.tokens}</span> },
    { header: 'Date', cell: (c) => c.date },
  ]

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="MessagesSquare" title={t('Conversation History')} />
        <DataTable
          caption="AI conversation history"
          columns={columns}
          rows={conversations}
          rowKey={(c) => c.title}
          loading={isLoading}
          mobileCard={(c) => (
            <>
              <MobileCardHeader title={t(c.title)} />
              <MobileCardRow label={t('User')}>{c.user}</MobileCardRow>
              <MobileCardRow label={t('Messages')}>{c.msgs}</MobileCardRow>
              <MobileCardRow label={t('Tokens')}>
                <span className="font-mono" dir="ltr">{c.tokens}</span>
              </MobileCardRow>
            </>
          )}
          empty={<EmptyState icon="MessagesSquare" title={t('No conversations yet')} />}
        />
      </>
    )
  }

  return (
    <>
      <FeatureHeader
        icon="MessagesSquare"
        title={t('Conversation History')}
        subtitle={t('AI conversation logs')}
      />
      <DataTable
        caption="AI conversation history"
        columns={columns}
        rows={conversations}
        rowKey={(c) => c.title}
        loading={isLoading}
        mobileCard={(c) => (
          <>
            <MobileCardHeader title={t(c.title)} />
            <MobileCardRow label={t('User')}>{c.user}</MobileCardRow>
            <MobileCardRow label={t('Messages')}>{c.msgs}</MobileCardRow>
            <MobileCardRow label={t('Tokens')}>
              <span className="font-mono" dir="ltr">
                {c.tokens}
              </span>
            </MobileCardRow>
          </>
        )}
        empty={<EmptyState icon="MessagesSquare" title={t('No conversations yet')} />}
      />
    </>
  )
}

// ── Integrations ────────────────────────────────────────────────────────────
type Integration = RowOf<'integrations'>

/** `integrations.status` is `not_connected | needs_credentials | sandbox | live`
 *  (`integrations_status_check`). Usable = live or sandbox. */
const isWorking = (i: Integration) => isIntegrationUsable(i.status)

export function Integrations() {
  const { t, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const { data: integrations = [], isLoading, isError, error, refetch } = useCollection('integrations')
  const [category, setCategory] = useState<string>('all')

  /* **A runtime health, or the honest absence of one (SAL-10).**
   *
   *  `live` and `sandbox` are the server's words, decided from stored
   *  credentials and a health check. A build with no API has never
   *  authenticated against anything, so it may not report a connected count —
   *  not even a zero, which is a claim about a server it never asked. It
   *  reports "Health unknown" instead, which is what the Integration Center
   *  says about the same integrations. */
  const health = isLive
    ? { label: 'Connected', value: integrations.filter(isWorking).length, caption: 'Live' }
    : { label: 'Connected', value: '—', caption: 'Health unknown' }

  const categories = useMemo(
    () => ['all', ...new Set(integrations.map((i) => i.cat))],
    [integrations]
  )
  const filtered = useMemo(
    () => (category === 'all' ? integrations : integrations.filter((i) => i.cat === category)),
    [integrations, category]
  )

  if (isLoading) return <Loading label="Loading integrations..." />
  if (isError) return <Card className="p-6"><ErrorState description={error?.message} onRetry={() => void refetch()} /></Card>

  if (isMobile) {
    return (
      <>
        <MobilePageHeader icon="Plug" title={t('Integrations')} />
        <StatRow stats={[
          { label: health.label, value: health.value, caption: health.caption, highlight: true },
          { label: 'Pending', value: integrations.filter((i) => i.status === 'needs_credentials').length, caption: 'Setup incomplete', tone: 'warning' },
        ]} />
        {/* The one place the runtime health is established (SAL-10). */}
        <p className="flex items-start gap-1.5 text-[11px] text-muted">
          <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
          <span>
            {isLive
              ? t(
                  'Live and sandbox are the server’s words: credentials complete and a health check that passed. A licence is not a connection.',
                )
              : t(
                  'This build has no API, so the runtime health of an integration cannot be established here — the Integration Center asks the server. A licence is not a connection.',
                )}
          </span>
        </p>
        <div className="flex flex-col gap-3">
          {filtered.map((integration: Integration) => {
            return (
              <Card key={integration.name} className="flex flex-col gap-3 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <span className="flex flex-shrink-0 rounded-[10px] bg-salis-blue/[.09] p-2.5 text-salis-blue">
                    <Icon name={integration.icon} size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-[15px] font-bold text-heading">
                      {rtl ? integration.ar : integration.name}
                    </h2>
                    <p className="text-xs text-muted">{t(integration.cat)}</p>
                  </div>
                  <IntegrationStatusBadge status={integration.status} />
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
      <FeatureHeader
        icon="Plug"
        title={t('Integrations')}
        subtitle={t('Connected systems and available connectors')}
      />
      <StatRow
        stats={[
          {
            label: health.label,
            value: health.value,
            caption: health.caption,
            highlight: true,
          },
          {
            label: 'Pending',
            value: integrations.filter((i) => i.status === 'needs_credentials').length,
            caption: 'Setup incomplete',
            tone: 'warning',
          },
          {
            label: 'Available',
            value: integrations.filter((i) => i.status === 'not_connected').length,
            caption: 'Not connected',
            tone: 'info',
          },
          { label: 'Categories', value: categories.length - 1, caption: 'Types' },
        ]}
      />

      {/* The one place the runtime health is established (SAL-10). */}
      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <span>
          {isLive
            ? t(
                'Live and sandbox are the server’s words: credentials complete and a health check that passed. A licence is not a connection.',
              )
            : t(
                'This build has no API, so the runtime health of an integration cannot be established here — the Integration Center asks the server. A licence is not a connection.',
              )}
        </span>
      </p>

      <ChipGroup label={t('Category')}>
        {categories.map((option) => (
          <Chip
            key={option}
            label={t(option === 'all' ? 'All' : option)}
            selected={category === option}
            onToggle={() => setCategory(option)}
          />
        ))}
      </ChipGroup>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((integration: Integration) => {
          return (
            <Card key={integration.name} className="flex flex-col gap-3 rounded-lg p-5">
              <div className="flex items-start gap-3">
                <span className="flex flex-shrink-0 rounded-[10px] bg-salis-blue/[.09] p-2.5 text-salis-blue">
                  <Icon name={integration.icon} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-[15px] font-bold text-heading">
                    {rtl ? integration.ar : integration.name}
                  </h2>
                  <p className="text-xs text-muted">{t(integration.cat)}</p>
                </div>
                <IntegrationStatusBadge status={integration.status} />
              </div>
              <p className="text-[13px] text-body">
                {rtl ? integration.ar_detail : integration.detail}
              </p>
            </Card>
          )
        })}
      </div>
    </>
  )
}
