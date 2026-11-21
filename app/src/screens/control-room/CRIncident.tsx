import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Drawer } from '@/components/ui/Drawer'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Textarea } from '@/components/ui/Textarea'
import { Toggle } from '@/components/ui/Toggle'
import type {
  CrIncidentDetail,
  CrIncidentStage,
  CrIncidentTarget,
  CrUpdateChannels,
} from '@/data/repository/rows-control-room'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useCrIncident, useHealthGroupActions } from './data'
import { CrBoardTabs, CrDetailBack, CrReadState, useActor } from './HealthGroupParts'
import { crHref } from './nav'
import { CrActionRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast, type CrActionRowProps } from './parts'
import { elapsed, fill, remaining, useCrHealthText, useCrText } from './text'

type IncidentTab = 'timeline' | 'affected' | 'comms' | 'review'
const TABS: readonly IncidentTab[] = ['timeline', 'affected', 'comms', 'review']
const STAGES: readonly CrIncidentStage[] = ['detect', 'assess', 'contain', 'fix', 'review']
const CHANNELS: readonly CrUpdateChannels[] = ['all', 'in_app']

/** «الحادثة» — one incident (CRIncident.Web / .iOS), opened from platform
 *  health and the home shortcut by its id.
 *
 *  Four tabs over one panel: the timeline (with the planned step waiting for
 *  its approval), the affected tenants and what they have pending, the
 *  updates sent and the next one due, and the post-incident review with its
 *  follow-ups. Beside it: the stage, who leads and who speaks to tenants, how
 *  long it has run, and the reassurance tenants are given. «تحديث المتأثرين»
 *  opens the update drawer; every action raises the toast with Undo. */
export function CRIncident() {
  const { t } = usePreferences()
  const { id = '' } = useParams()
  const incident = useCrIncident(id)

  if (incident.isPending || incident.isError) {
    const back = crHref('health')
    return (
      <CrReadState
        header={<IncidentHeader />}
        query={incident}
        loading={t('Reading the incident…')}
        notServed={{
          title: t('This server does not serve incidents yet'),
          description: t('The timeline, the affected tenants and the updates are read from the platform API. Nothing is shown here rather than an invented incident.'),
        }}
        failed={t('Could not read the incident')}
        notFound={{
          title: t('No incident with this number'),
          description: t('It may have been opened in another environment, or the link is incomplete.'),
          action: back ? (
            <Link to={back} className="text-sm font-semibold text-link">
              {t('Back to platform health')}
            </Link>
          ) : undefined,
        }}
      />
    )
  }
  return <IncidentBody data={incident.data} />
}

function IncidentHeader({ title, subtitle, action }: { title?: string; subtitle?: string; action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <>
      <CrDetailBack to="health" label={t('Platform health')} />
      <PageHeader title={title ?? t('The incident')} subtitle={subtitle} primaryAction={action} />
    </>
  )
}

function IncidentBody({ data }: { data: CrIncidentDetail }) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrHealthText()
  const say = useUndoToast()
  const actor = useActor()
  const { actOnIncident } = useHealthGroupActions()
  const [tab, setTab] = useState<IncidentTab>('timeline')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const i = data.incident
  const open = i.status !== 'resolved'
  const staffFirst = (id: string | null) => {
    const member = [data.lead, data.comms].find((s) => s && s.id === id)
    return member ? text.firstName(member) : ''
  }

  const act = async (target: CrIncidentTarget, title: string, outcome: string) => {
    setBusy(target.id)
    try {
      const done = await actOnIncident.mutateAsync({ incidentId: i.id, target, actor })
      say(`${title} · ${outcome}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const rows = ((): (CrActionRowProps & { id: string })[] => {
    switch (tab) {
      case 'timeline':
        return data.events.map((e) => {
          const pending = e.approval !== null && e.approval.approvedAt === null
          const result = t('Deploy approved')
          const title = e.planned ? t('Next') : words.clock(e.at)
          return {
            id: e.id,
            title,
            subtitle: e.planned ? `${words.bi(e)} · ${words.when(e.at)}` : words.bi(e),
            value: e.figure !== null ? words.num(e.figure) : undefined,
            chip: pending ? { label: t('Waiting'), tone: 'attention' } : undefined,
            action: pending
              ? { label: t('Approve the deploy'), busy: busy === e.id, onClick: () => void act({ kind: 'approve_step', id: e.id }, words.bi(e), result) }
              : undefined,
            outcome: e.approval?.approvedAt ? result : undefined,
          }
        })
      case 'affected': {
        const list = data.affected.map((a) => ({
          id: a.tenantId,
          title: text.name(a),
          subtitle: [
            fill(t('{count} invoices pending'), { count: words.num(a.pendingInvoices) }),
            a.branches !== null && a.branches > 1 ? fill(t('{count} branches'), { count: a.branches }) : null,
            a.ticketCode,
          ]
            .filter(Boolean)
            .join(' · '),
          value: words.num(a.pendingInvoices),
          chip: a.pendingInvoices >= 50 ? { label: t('Most pending'), tone: 'attention' as const } : undefined,
        }))
        const others = data.othersAffected
        if (others) {
          list.push({
            id: 'others',
            title: data.affected.length
              ? fill(t('{count} other tenants'), { count: others.tenants })
              : fill(t('{count} tenants'), { count: others.tenants }),
            subtitle:
              others.pendingInvoices > 0
                ? fill(t('Fewer than {count} invoices each'), { count: others.maxEach + 1 })
                : t('Nothing pending'),
            value: words.num(others.pendingInvoices),
            chip: undefined,
          })
        }
        return list
      }
      case 'comms': {
        const list: (CrActionRowProps & { id: string })[] = [...data.updates].reverse().map((u) => ({
          id: u.id,
          title: fill(t('Update {n} · {time}'), { n: u.n, time: words.clock(u.at) }),
          subtitle: [
            fill(t('Sent to {count} tenants · read by {read}'), { count: u.tenants, read: u.readBy }),
            words.updateChannels(u.channels),
          ].join(' · '),
        }))
        list.push({
          id: 'status-page',
          title: t('Status page'),
          subtitle: [
            data.statusPage.updatedAt ? fill(t('Updated {time}'), { time: words.clock(data.statusPage.updatedAt) }) : null,
            fill(t('{count} subscribers'), { count: words.num(data.statusPage.subscribers) }),
          ]
            .filter(Boolean)
            .join(' · '),
        })
        if (open && data.nextUpdateDueAt) {
          const left = remaining(new Date(data.nextUpdateDueAt).getTime() - Date.now())
          list.push({
            id: 'next-update',
            title: t('Next update'),
            subtitle: left.late ? fill(t('{time} overdue'), { time: left.label }) : fill(t('Within {minutes} minutes'), { minutes: left.minutes }),
            chip: { label: t('Update due'), tone: 'attention' },
            action: { label: t('Send it now'), onClick: () => setDrawerOpen(true) },
          })
        }
        return list
      }
      case 'review': {
        const list: (CrActionRowProps & { id: string })[] = []
        if (data.rootCause) list.push({ id: 'root-cause', title: t('Root cause'), subtitle: words.bi(data.rootCause) })
        if (data.whatWorked) list.push({ id: 'what-worked', title: t('What worked'), subtitle: words.bi(data.whatWorked) })
        data.followUps.forEach((f, index) => {
          const title = fill(t('Action {n}'), { n: index + 1 })
          const result = t('Task created')
          list.push({
            id: f.id,
            title,
            subtitle: [words.bi(f), staffFirst(f.ownerId)].filter(Boolean).join(' · '),
            chip: f.taskCreatedAt ? undefined : { label: t('Open'), tone: 'neutral' },
            action: f.taskCreatedAt
              ? undefined
              : { label: t('Create a task'), busy: busy === f.id, onClick: () => void act({ kind: 'create_task', id: f.id }, title, result) },
            outcome: f.taskCreatedAt ? result : undefined,
          })
        })
        return list
      }
    }
  })()

  const tabLabel = (id: IncidentTab) => {
    switch (id) {
      case 'timeline':
        return t('Incident timeline')
      case 'affected':
        return t('Affected')
      case 'comms':
        return t('Communication')
      case 'review':
        return t('After the incident')
    }
  }

  const subtitle = [
    text.name({ name: i.title, nameAr: i.titleAr }),
    fill(t('started {time}'), { time: words.clock(i.startedAt) }),
    fill(t('{count} tenants'), { count: i.affectedTenants }),
    fill(t('Severity {n}'), { n: i.severity }),
    open ? null : words.incidentStatus(i.status),
  ]
    .filter(Boolean)
    .join(' · ')

  const update = open ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Send" size={18} />
      {t('Update the affected')}
    </Button>
  ) : undefined

  const current = STAGES.indexOf(data.stage)
  const duration = elapsed(i.startedAt, open ? Date.now() : new Date(i.lastUpdateAt ?? i.startedAt).getTime())

  return (
    <>
      <IncidentHeader
        title={fill(t('Incident {code}'), { code: i.code })}
        subtitle={subtitle}
        action={update ? <span className="hidden desktop:inline-flex">{update}</span> : undefined}
      />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <CrBoardTabs
          className="flex-[999_1_560px]"
          label={t('View')}
          tabs={TABS.map((id) => ({ id, label: tabLabel(id) }))}
          value={tab}
          onChange={setTab}
        >
          <CrPanel title={t('What happened and what we are doing')}>
            {rows.length ? (
              rows.map(({ id, ...row }) => <CrActionRow key={id} {...row} />)
            ) : (
              <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
            )}
          </CrPanel>
        </CrBoardTabs>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Stages')}>
            <ol className="m-0 flex list-none flex-col gap-1 p-0">
              {STAGES.map((stage, index) => {
                const done = index < current || (!open && index === current)
                const now = index === current && open
                return (
                  <li
                    key={stage}
                    aria-current={now ? 'step' : undefined}
                    className={cn('flex min-h-10 items-center gap-2.5 border-t border-border text-sm', now ? 'font-semibold text-heading' : 'text-body')}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        done ? 'bg-salis-blue text-white' : now ? 'bg-salis-orange text-on-orange' :'bg-chip text-muted',
                      )}
                    >
                      {done ? <Icon name="Check" size={14} /> : index + 1}
                    </span>
                    <span>{words.stage(stage)}</span>
                    {done ? <span className="sr-only">{t('Done')}</span> : null}
                  </li>
                )
              })}
            </ol>
          </CrPanel>

          <CrPanel title={t('The incident')}>
            <CrStatRow label={t('Incident commander')} value={data.lead ? text.name(data.lead) : t('Not assigned')} />
            <CrStatRow label={t('Communication')} value={data.comms ? text.name(data.comms) : t('Not assigned')} />
            <CrStatRow label={t('Duration')} value={duration} mono />
            <CrStatRow label={t('Linked tickets')} value={words.num(data.linkedTickets)} mono />
          </CrPanel>

          {data.assurance ? (
            <CrPanel title={words.bi(data.assurance.title)}>
              <p className="m-0 border-t border-border pt-2.5 text-sm text-body">{words.bi(data.assurance.body)}</p>
            </CrPanel>
          ) : null}
        </div>
      </div>

      {update ? (
        <CrMobileActionBar>
          <Button variant="primary" size="lg" className="w-full" onClick={() => setDrawerOpen(true)}>
            {t('Update the affected')}
          </Button>
        </CrMobileActionBar>
      ) : null}

      {open ? <IncidentUpdateDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} data={data} /> : null}
    </>
  )
}

/** «تحديث للمتأثرين» — the message, its channels, and whether it is attached
 *  to the linked tickets. Opens with the incident's prepared message under
 *  the next update's number. */
function IncidentUpdateDrawer({ open, onClose, data }: { open: boolean; onClose: () => void; data: CrIncidentDetail }) {
  const { t } = usePreferences()
  const words = useCrHealthText()
  const say = useUndoToast()
  const { sendIncidentUpdate } = useHealthGroupActions()
  const i = data.incident
  const nextN = Math.max(i.updatesSent, ...data.updates.map((u) => u.n)) + 1
  const opening = `${fill(t('Update {n}'), { n: nextN })}: ${words.bi(data.draft)}`
  const [message, setMessage] = useState(opening)
  const [channels, setChannels] = useState<CrUpdateChannels>('all')
  const [attach, setAttach] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setError(null)
    onClose()
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!message.trim()) return setError(t('Write the message tenants will read.'))
    setError(null)
    try {
      const sent = await sendIncidentUpdate.mutateAsync({ incidentId: i.id, draft: { message, channels, attachToTickets: attach } })
      say(
        [
          fill(t('Update {n} sent'), { n: sent.update.n }),
          fill(t('{count} tenants'), { count: sent.update.tenants }),
          sent.update.attachedToTickets ? fill(t('{count} tickets'), { count: sent.update.attachedToTickets }) : null,
        ]
          .filter(Boolean)
          .join(' · '),
        sent.undo,
      )
      setMessage(`${fill(t('Update {n}'), { n: sent.update.n + 1 })}: ${words.bi(data.draft)}`)
      onClose()
    } catch {
      setError(t('The update was not sent. Try again.'))
    }
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title={fill(t('Update to the affected · {count} tenants'), { count: i.affectedTenants })}
      width="w-full desktop:w-[440px]"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-heading">{t('Message')}</span>
          <Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} aria-invalid={error ? true : undefined} maxLength={600} />
        </label>

        <span className="text-[13px] font-semibold text-heading">{t('Channels')}</span>
        <ChipGroup label={t('Channels')}>
          {CHANNELS.map((code) => (
            <Chip key={code} label={words.updateChannels(code)} selected={channels === code} onToggle={() => setChannels(code)} />
          ))}
        </ChipGroup>

        <div className="flex min-h-[52px] items-center justify-between gap-3 border-t border-border pt-2">
          <span className="text-sm font-semibold text-heading">{t('Attach to the linked tickets')}</span>
          <Toggle on={attach} onToggle={() => setAttach((v) => !v)} label={t('Attach to the linked tickets')} />
        </div>

        {error ? (
          <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
            {error}
          </p>
        ) : null}

        <Button type="submit" variant="primary" size="lg" loading={sendIncidentUpdate.isPending} className="mt-2 w-full">
          {t('Send the update')}
        </Button>
      </form>
    </Drawer>
  )
}
