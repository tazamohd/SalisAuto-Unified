import { useState } from 'react'
import { useNavigate } from 'react-router'
import { PageHeader } from '@/components/ui/PageHeader'
import type { StatusTone } from '@/components/ui/StatusChip'
import type {
  CrHealth as CrHealthData,
  CrHealthCheckRow,
  CrHealthFilter,
  CrHealthState,
  CrHealthTab,
} from '@/data/repository/rows-control-room'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCrHealth, useHealthGroupActions } from './data'
import { CrBoardTabs, CrMeterRow, CrReadState, useActor } from './HealthGroupParts'
import { crHref } from './nav'
import { CrActionRow, CrFilterCards, CrLinkRow, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { fill, useCrHealthText, useCrText } from './text'

const TABS: readonly CrHealthTab[] = ['services', 'integrations', 'performance', 'alerts']

/** A health state's chip: working is the blue tint; an affected or critical
 *  line is solid orange; the rest of what needs a look is the orange tint,
 *  told apart by its word. */
function healthTone(state: CrHealthState): StatusTone {
  if (state === 'ok') return 'progress'
  if (state === 'affected' || state === 'critical') return 'hot'
  return 'attention'
}

/** Whether a line answers to a filter card. */
function matchesHealthFilter(row: CrHealthCheckRow, filter: CrHealthFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'ok':
      return row.state === 'ok'
    case 'affected':
      return row.state === 'affected'
    case 'alerts':
      return row.alert
  }
}

/** «صحة المنصة» — platform health (CRHealth.Web / .iOS): services, outside
 *  links, performance and alerts, live, every alert with an owner.
 *
 *  The four cards filter the board inside the selected tab. A line with an
 *  action (add queue workers, send the slowest screen to engineering, renew
 *  the certificate) turns into its outcome in place and raises the toast with
 *  Undo; the e-invoicing line opens its incident. Beside it: the platform's
 *  load, who is on call now and next, and the incident in progress. */
export function CRHealth() {
  const { t } = usePreferences()
  const health = useCrHealth()
  const header = <HealthHeader />

  if (health.isPending || health.isError) {
    return (
      <CrReadState
        header={header}
        query={health}
        loading={t('Reading platform health…')}
        notServed={{
          title: t('This server does not serve platform health yet'),
          description: t('Service states, alerts and the platform load are read from the platform API. Nothing is shown here rather than invented figures.'),
        }}
        failed={t('Could not read platform health')}
      />
    )
  }
  return <HealthBody data={health.data} />
}

function HealthHeader() {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Platform health')}
      titleEn="Platform health"
      subtitle={t('Services, external links and performance, live · every alert has an owner')}
    />
  )
}

function HealthBody({ data }: { data: CrHealthData }) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrHealthText()
  const say = useUndoToast()
  const actor = useActor()
  const navigate = useNavigate()
  const { actOnHealthCheck } = useHealthGroupActions()
  const [tab, setTab] = useState<CrHealthTab>('services')
  const [filter, setFilter] = useState<CrHealthFilter>('all')
  const [busy, setBusy] = useState<string | null>(null)

  const components = data.checks.filter((c) => c.kind === 'component')
  const cards = [
    { key: 'all' as const, label: t('Services'), value: components.length },
    { key: 'ok' as const, label: t('Working'), value: components.filter((c) => c.state === 'ok').length },
    { key: 'affected' as const, label: t('Impacted'), value: components.filter((c) => c.state === 'affected').length, attention: true },
    { key: 'alerts' as const, label: t('Open alerts'), value: data.checks.filter((c) => c.kind === 'alert' && c.alert).length, attention: true },
  ]

  const staffName = (id: string | null) => {
    const member = [...data.staff, ...(data.onCall.next ? [data.onCall.next.staff] : [])].find((s) => s.id === id)
    return member ? text.firstName(member) : ''
  }

  const title = (row: CrHealthCheckRow): string => {
    const name = text.name(row)
    if (row.kind === 'region') return row.tenants !== null ? `${name} · ${fill(t('{count} tenants'), { count: row.tenants })}` : name
    if (row.kind === 'screen') return fill(t('Slowest screen: {name}'), { name })
    if (row.kind === 'alert' && row.alertRule) {
      const expires = row.metrics.find((m) => m.kind === 'expires_at')
      return words.alertTitle(row.alertRule.rule, row.alertRule.threshold, expires && 'at' in expires ? expires.at : null)
    }
    return name
  }

  /** What a taken action did, in words. */
  const result = (done: NonNullable<CrHealthCheckRow['done']>): string => {
    switch (done.action) {
      case 'add_workers':
        /* Arabic writes two as the dual, not a figure. */
        return done.count === 2 ? t('Two workers added') : fill(t('{count} workers added'), { count: done.count ?? 0 })
      case 'escalate':
        return fill(t('Sent to {name}'), { name: staffName(done.assigneeId) })
      case 'renew_certificate':
        return t('Renewed · one year')
    }
  }

  const act = async (row: CrHealthCheckRow) => {
    setBusy(row.id)
    try {
      const acted = await actOnHealthCheck.mutateAsync({ checkId: row.id, actor })
      say(acted.check.done ? `${title(row)} · ${result(acted.check.done)}` : title(row), acted.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const describe = (row: CrHealthCheckRow): CrActionRowProps => {
    const incidentTo = row.incidentId && row.kind === 'component' ? crHref('incident', row.incidentId) : null
    const queued = row.metrics.find((m) => m.kind === 'queued')
    const value =
      row.uptimePct !== null ? words.pct(row.uptimePct) : queued && 'value' in queued ? words.num(queued.value) : undefined
    const action: CrActionRowProps['action'] = incidentTo
      ? { label: t('Open the incident'), onClick: () => navigate(incidentTo) }
      : row.action
        ? { label: words.healthAction(row.action), busy: busy === row.id, onClick: () => void act(row) }
        : undefined
    return {
      title: title(row),
      subtitle: row.metrics.map((m) => words.metric(m, data.staff)).filter(Boolean).join(' · '),
      chip: row.state ? { label: words.healthState(row.state), tone: healthTone(row.state) } : undefined,
      value,
      action,
      outcome: row.done ? result(row.done) : undefined,
    }
  }

  const rows = data.checks.filter((c) => c.tab === tab && matchesHealthFilter(c, filter))
  const incidentTo = data.activeIncident ? crHref('incident', data.activeIncident.id) : null
  const r = data.resources

  return (
    <>
      <HealthHeader />

      <CrBoardTabs label={t('View')} tabs={TABS.map((id) => ({ id, label: words.healthTab(id) }))} value={tab} onChange={setTab}>
        <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

        <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
            <CrPanel title={words.healthTab(tab)}>
              {rows.length ? (
                rows.map((row) => <CrActionRow key={row.id} {...describe(row)} />)
              ) : (
                <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
              )}
            </CrPanel>
          </div>

          <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
            <CrPanel title={t('Resources')}>
              <CrMeterRow label={t('Processor')} value={words.pct(r.cpuPct)} pct={r.cpuPct} attention={r.cpuPct >= 80} />
              <CrMeterRow label={t('Memory')} value={words.pct(r.memoryPct)} pct={r.memoryPct} attention={r.memoryPct >= 80} />
              <CrMeterRow label={t('Storage')} value={words.pct(r.storagePct)} pct={r.storagePct} attention={r.storagePct >= 80} />
              <CrMeterRow
                label={t('Message queue')}
                value={words.num(r.queueDepth)}
                pct={(r.queueDepth / r.queueAlertAt) * 100}
                attention={r.queueDepth >= r.queueAlertAt}
              />
            </CrPanel>

            <CrPanel title={t('On call')}>
              {data.onCall.now ? (
                <CrStatRow label={t('Now')} value={`${text.name(data.onCall.now)} · ${words.role(data.onCall.now.role)}`} />
              ) : (
                <CrStatRow label={t('Now')} value={t('Nobody on call')} />
              )}
              {data.onCall.next ? (
                <CrStatRow label={fill(t('From {time}'), { time: words.clock(data.onCall.next.from) })} value={text.name(data.onCall.next.staff)} />
              ) : null}
            </CrPanel>

            {data.activeIncident && incidentTo ? (
              <CrPanel title={t('The incident')}>
                <CrLinkRow to={incidentTo} title={data.activeIncident.code} caption={text.name({ name: data.activeIncident.title, nameAr: data.activeIncident.titleAr })} />
              </CrPanel>
            ) : null}
          </div>
        </div>
      </CrBoardTabs>
    </>
  )
}
