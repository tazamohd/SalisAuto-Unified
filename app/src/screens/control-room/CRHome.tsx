import { useState, type ReactNode } from 'react'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import type { CrDecision, CrHome as CrHomeData, CrHomeFilter } from '@/data/repository/rows-control-room'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useControlRoomActions, useControlRoomHome } from './data'
import { crHref } from './nav'
import { NewTicketDrawer } from './NewTicketDrawer'
import {
  CrActionRow,
  CrFilterCards,
  CrLinkRow,
  CrMobileActionBar,
  CrPanel,
  CrStatRow,
  useUndoToast,
  type CrActionRowProps,
} from './parts'
import { fill, remaining, useCrText } from './text'

/** Which filter card a queue line answers to. The churn line has none: it
 *  shows under «يحتاجك» only. */
const FILTER_OF: Record<CrDecision['kind'], CrHomeFilter | null> = {
  incident: 'incidents',
  ticket: 'sla',
  request: 'requests',
  churn: null,
}

const numbers = (n: number) => n.toLocaleString('en-US')

/** «غرفة التحكم» — the Control Room home (CRHome.Web / .Tab / .iOS, light and
 *  dark): everything that needs a platform decision today.
 *
 *  The four cards are the page's filter; the queue's lines each carry their
 *  one action, which turns into its outcome in place and raises the toast
 *  with Undo. Beside it: the systems right now, the platform today, and the
 *  shortcuts to the screens those figures open — each only once that screen
 *  is routed. The bulk suggestion approves every customization that touches
 *  no mandatory invoice field.
 *
 *  This is the model screen for the area: its states (loading, not served by
 *  this server, failed with retry, empty filter) and its read/act/undo loop are
 *  the pattern the other Control Room screens follow. */
export function CRHome() {
  const { t, language } = usePreferences()
  const home = useControlRoomHome()

  if (home.isPending) {
    return (
      <>
        <HomeHeader />
        <Card className="p-6">
          <Loading label={t('Reading the Control Room…')} />
        </Card>
      </>
    )
  }

  if (home.isError) {
    return (
      <>
        <HomeHeader />
        <Card className="p-4">
          {isNotServed(home.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve the Control Room home yet')}
              description={t('The queue, the system states and the platform figures are read from the platform API. Nothing is shown here rather than invented figures.')}
            />
          ) : (
            <ErrorState title={t('Could not read the Control Room')} onRetry={() => void home.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <HomeBody data={home.data} subtitle={formatDate(home.data.date, language, { weekday: 'long', day: 'numeric', month: 'long' })} />
}

function HomeHeader({ subtitle, action }: { subtitle?: string; action?: ReactNode }) {
  const { t } = usePreferences()
  const lead = t('Everything that needs a decision today, in one place')
  return (
    <PageHeader
      title={t('Control room')}
      titleEn="Control room"
      subtitle={subtitle ? `${lead} · ${subtitle}` : lead}
      primaryAction={action}
    />
  )
}

function HomeBody({ data, subtitle }: { data: CrHomeData; subtitle: string }) {
  const { t } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const say = useUndoToast()
  const { decide, approveRequests } = useControlRoomActions()
  const [filter, setFilter] = useState<CrHomeFilter>('all')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [bulkDone, setBulkDone] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  /* Only the demo store takes a new ticket today; the live server has no
   * platform-ticket route, so the action is not offered there. */
  const canCreateTicket = controlRoomApi.mode === 'demo'
  const staffName = (id: string | null) => {
    const member = data.staff.find((s) => s.id === id)
    return member ? text.firstName(member) : ''
  }

  const open = data.decisions.filter((d) => !data.outcomes[d.id]).length
  const cards = [
    { key: 'all' as const, label: t('Needs you'), value: open },
    { key: 'requests' as const, label: t('Requests to review'), value: data.counts.requestsPending },
    { key: 'sla' as const, label: t('Tickets near their SLA'), value: data.counts.ticketsNearSla, attention: true },
    { key: 'incidents' as const, label: t('Open incidents'), value: data.counts.openIncidents, attention: true },
  ]

  const run = async (decision: CrDecision, title: string, outcome: string) => {
    setBusy(decision.id)
    try {
      const done = await decide.mutateAsync({ decisionId: decision.id, actor: { name: userName } })
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const rows = data.decisions
    .filter((d) => filter === 'all' || FILTER_OF[d.kind] === filter)
    .map((d) => ({ id: d.id, ...describe(d) }))

  function describe(d: CrDecision): Omit<CrActionRowProps, 'action'> & { actionLabel: string; result: string } {
    const outcome = data.outcomes[d.id]
    switch (d.kind) {
      case 'incident': {
        const i = d.incident
        const result = fill(t('Update sent to {count} tenants'), { count: i.affectedTenants })
        return {
          title: text.name({ name: i.title, nameAr: i.titleAr }),
          subtitle: [
            i.code,
            fill(t('{count} tenants affected'), { count: i.affectedTenants }),
            fill(t('started {time}'), { time: text.clock(i.startedAt) }),
            fill(t('lead {name}'), { name: staffName(i.leadId) }),
          ].join(' · '),
          chip: { label: t('Ongoing'), tone: 'hot' },
          actionLabel: t('Send update'),
          result,
          outcome: outcome ? result : undefined,
        }
      }
      case 'ticket': {
        const k = d.ticket
        const who = text.name({ name: k.requesterName, nameAr: k.requesterNameAr })
        const left = remaining(new Date(k.slaDueAt).getTime() - Date.now())
        const clock = left.late
          ? fill(t('{time} overdue'), { time: left.label })
          : left.minutes < 60
            ? fill(t('{minutes} min left'), { minutes: left.minutes })
            : fill(t('{time} left'), { time: left.label })
        const link = d.action === 'link_incident' && d.incident
        const result = link
          ? t('Linked and the automatic reply sent')
          : fill(t('Taken · {name}'), { name: outcome?.assigneeName ?? userName })
        return {
          title: `${k.code} · ${who}${k.requesterKind === 'individual' ? ` (${text.requester('individual')})` : ''}`,
          subtitle: [`«${k.subject}»`, text.channel(k.channel), clock].join(' · '),
          chip: { label: k.priority, tone: k.priority === 'P1' ? 'hot' : k.priority === 'P3' ? 'neutral' : 'attention' },
          actionLabel: link ? t('Link to incident') : t('Take'),
          result,
          outcome: outcome ? result : undefined,
        }
      }
      case 'request': {
        const r = d.request
        const tenant = text.name({ name: r.tenantName, nameAr: r.tenantNameAr })
        const amount = r.amountHalalas !== null ? formatHalalas(r.amountHalalas, { bare: true }) : undefined
        const city = text.name({ name: r.city ?? '', nameAr: r.cityAr })
        const branches = r.branches !== null ? fill(t('{count} branches'), { count: r.branches }) : null
        const done = (result: string) => (outcome ? result : undefined)
        if (r.kind === 'signup') {
          const result = t('Approved · setup link sent')
          return {
            title: city ? `${tenant} · ${city}` : tenant,
            subtitle: [
              t('New subscription'),
              r.plan ? text.plan(r.plan) : null,
              branches,
              r.autoChecksPassed ? t('Passed the automatic checks') : t('Automatic checks need a look'),
            ].filter(Boolean).join(' · '),
            value: amount,
            chip: { label: t('New'), tone: 'done' },
            actionLabel: t('Approve'),
            result,
            outcome: done(result),
          }
        }
        if (r.kind === 'upgrade') {
          const result = r.discountPct ? t('Discount approved') : t('Approved')
          return {
            title: tenant,
            subtitle: [
              r.plan === 'enterprise' ? t('Upgrade to Enterprise') : fill(t('Upgrade to {plan}'), { plan: r.plan ? text.plan(r.plan) : '' }),
              branches,
              r.discountPct ? fill(t('{pct}% discount needs your approval'), { pct: r.discountPct }) : null,
            ].filter(Boolean).join(' · '),
            value: amount,
            chip: r.discountPct ? { label: t('Discount'), tone: 'attention' } : { label: t('Upgrade'), tone: 'progress' },
            actionLabel: r.discountPct ? t('Approve discount') : t('Approve'),
            result,
            outcome: done(result),
          }
        }
        if (r.kind === 'customization') {
          const result = t('Approved · applies to new invoices')
          return {
            title: tenant,
            subtitle: `${t('Customization request')}: ${r.detail ?? ''}`,
            chip: { label: t('Customization'), tone: 'progress' },
            actionLabel: t('Approve'),
            result,
            outcome: done(result),
          }
        }
        const result = t('Refund approved')
        return {
          title: `${fill(t('Refund {amount}'), { amount: amount ?? '' })} · ${tenant}`,
          subtitle: [
            r.requestedById ? fill(t('Requested by {name}'), { name: staffName(r.requestedById) }) : null,
            t('Billing'),
            r.needsSecondApproval ? t('Needs a second approval') : null,
          ].filter(Boolean).join(' · '),
          value: amount,
          chip: { label: t('Approval'), tone: 'attention' },
          actionLabel: t('Approve'),
          result,
          outcome: done(result),
        }
      }
      case 'churn': {
        const result = fill(t('Distributed to {name}'), { name: staffName(d.churn.ownerId) })
        return {
          title: fill(t('{count} tenants at risk of cancelling'), { count: d.churn.tenantIds.length }),
          subtitle: `${
            d.churn.inactiveDays === 7
              ? t('No sign-in for a week or more')
              : fill(t('No sign-in for {days} days or more'), { days: d.churn.inactiveDays })
          } · ${t('Customer success')}`,
          chip: { label: t('Follow up'), tone: 'neutral' },
          actionLabel: t('Distribute'),
          result,
          outcome: outcome ? result : undefined,
        }
      }
    }
  }

  const approveAll = async () => {
    const ids = data.bulkApprovable.map((r) => r.id)
    try {
      const done = await approveRequests.mutateAsync(ids)
      setBulkDone(true)
      say(fill(t('{count} requests approved'), { count: ids.length }), async () => {
        await done.undo()
        setBulkDone(false)
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const shortcuts = [
    data.activeIncident
      ? {
          to: crHref('incident', data.activeIncident.id),
          title: t('The incident in progress'),
          caption: `${data.activeIncident.code} · ${t('Timeline and affected tenants')}`,
        }
      : null,
    data.nextSignup
      ? {
          to: crHref('review', data.nextSignup.id),
          title: fill(t('Review {name}'), { name: text.name({ name: data.nextSignup.tenantName, nameAr: data.nextSignup.tenantNameAr }) }),
          caption: [t('New subscription'), data.nextSignup.branches !== null ? fill(t('{count} branches'), { count: data.nextSignup.branches }) : null]
            .filter(Boolean)
            .join(' · '),
        }
      : null,
    { to: crHref('comms'), title: t('Communication centre'), caption: t('An announcement or a status-page update') },
    { to: crHref('audit'), title: t('Audit log'), caption: t('Every platform action, with its reason') },
  ].filter((s): s is { to: string; title: string; caption: string } => Boolean(s?.to))

  const newTicket = canCreateTicket ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Plus" size={18} />
      {t('New ticket')}
    </Button>
  ) : undefined

  return (
    <>
      <HomeHeader subtitle={subtitle} action={newTicket ? <span className="hidden desktop:inline-flex">{newTicket}</span> : undefined} />

      <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {data.bulkApprovable.length > 0 && !suggestionDismissed ? (
            <AiSuggestionCard
              action={bulkDone ? undefined : { label: fill(t('Approve {count}'), { count: data.bulkApprovable.length }), onClick: () => void approveAll() }}
              onDismiss={() => setSuggestionDismissed(true)}
            >
              <span className="flex flex-col gap-1">
                <span>
                  {fill(t('{count} template customization requests meet the criteria and change no mandatory invoice field. Approve them in one go.'), {
                    count: data.bulkApprovable.length,
                  })}
                </span>
                {bulkDone ? (
                  <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                    <Icon name="Check" size={16} />
                    {t('Done')}
                  </span>
                ) : null}
              </span>
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={t('Needs your call')}>
            {rows.length ? (
              rows.map(({ id, actionLabel, result, ...row }) => {
                const decision = data.decisions.find((d) => d.id === id)
                return (
                  <CrActionRow
                    key={id}
                    {...row}
                    action={
                      decision
                        ? { label: actionLabel, busy: busy === id, onClick: () => void run(decision, row.title, result) }
                        : undefined
                    }
                  />
                )
              })
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Systems right now')}>
            {data.components.map((row) =>
              row.status === 'operational' && row.uptimePct !== null ? (
                <CrStatRow key={row.key} label={text.component(row.key)} value={`${row.uptimePct}%`} mono />
              ) : (
                <CrStatRow key={row.key} label={text.component(row.key)} value={text.componentState(row)} />
              ),
            )}
          </CrPanel>

          <CrPanel title={t('The platform today')}>
            <CrStatRow label={t('Active tenants')} value={numbers(data.today.activeTenants)} mono />
            <CrStatRow label={t('Users online')} value={numbers(data.today.onlineUsers)} mono />
            <CrStatRow label={t('Invoices today')} value={numbers(data.today.invoicesToday)} mono />
            <CrStatRow label={t('Monthly recurring revenue')} value={formatHalalas(data.today.mrrHalalas)} mono />
          </CrPanel>

          {shortcuts.length ? (
            <CrPanel title={t('Shortcuts')}>
              {shortcuts.map((s) => (
                <CrLinkRow key={s.to} to={s.to} title={s.title} caption={s.caption} />
              ))}
            </CrPanel>
          ) : null}
        </div>
      </div>

      {newTicket ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('New ticket')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {canCreateTicket ? <NewTicketDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} staff={data.staff} /> : null}
    </>
  )
}
