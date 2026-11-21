import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { Toggle } from '@/components/ui/Toggle'
import { controlRoomApi, SLA_HOURS, SLA_WARNING_MS } from '@/data/repository/apis-control-room'
import type {
  CrPriority,
  CrRequesterKind,
  CrStaffRow,
  CrTicketBoard,
  CrTicketListItem,
  CrTicketNextAction,
  CrTicketRow,
} from '@/data/repository/rows-control-room'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isNotServed, useControlRoomTickets, useTicketsGroupActions } from './data'
import { crHref } from './nav'
import { NewTicketDrawer } from './NewTicketDrawer'
import { CrFilterCards, CrLinkRow, CrMobileActionBar, CrPanel, CrStatRow, useUndoToast } from './parts'
import { fill, useCrText, useCrTicketsText } from './text'

type TicketFilter = 'all' | 'mine' | 'unowned' | 'sla'

const TABS: readonly CrRequesterKind[] = ['tenant', 'individual', 'internal']
const PRIORITIES: readonly CrPriority[] = ['P1', 'P2', 'P3']

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** «التذاكر» — the platform team's ticket board (CRTickets.Web / .iOS).
 *
 *  Every message from a tenant, an individual or a SALIS staff member is a
 *  ticket with an SLA and an owner. The tabs split the board by who wrote in;
 *  the four cards filter it; each line carries the one next step the triage
 *  proposes, which becomes its outcome in place with Undo on the toast. The
 *  suggestion gives every unowned ticket an owner by skill and load; the side
 *  panels show the SLA per priority and the routing switches. A line's code
 *  opens the ticket. States follow CRHome: loading, not served by this
 *  server, failed with retry. */
export function CRTickets() {
  const { t } = usePreferences()
  const board = useControlRoomTickets()

  if (board.isPending) {
    return (
      <>
        <TicketsHeader />
        <Card className="p-6">
          <Loading label={t('Reading the tickets…')} />
        </Card>
      </>
    )
  }

  if (board.isError) {
    return (
      <>
        <TicketsHeader />
        <Card className="p-4">
          {isNotServed(board.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve platform tickets yet')}
              description={t('Tickets, their owners and their SLAs are read from the platform API. Nothing is shown here rather than invented tickets.')}
            />
          ) : (
            <ErrorState title={t('Could not read the tickets')} onRetry={() => void board.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <TicketsBody data={board.data} />
}

function TicketsHeader({ action }: { action?: ReactNode }) {
  const { t } = usePreferences()
  return (
    <PageHeader
      title={t('Tickets')}
      titleEn="Tickets"
      subtitle={t('Every message from a tenant, an individual or a staff member becomes a ticket with an SLA and an owner')}
      primaryAction={action}
    />
  )
}

/** Who holds a ticket, in the reader's language: the named holder, else the
 *  listed staff member, else nobody. */
export function useTicketHolder(staff: readonly CrStaffRow[]) {
  const text = useCrText()
  return (ticket: Pick<CrTicketRow, 'assigneeId' | 'assigneeName'>): string | null => {
    if (ticket.assigneeName) return ticket.assigneeName
    const member = staff.find((s) => s.id === ticket.assigneeId)
    return member ? text.firstName(member) : null
  }
}

/** What a taken step did, in words — the line's outcome and the toast. */
function useTicketOutcomeText(staff: readonly CrStaffRow[]) {
  const { t } = usePreferences()
  const text = useCrText()
  /** `taker` is who took it, for a «استلام». */
  return (next: CrTicketNextAction, taker: string): string => {
    switch (next.kind) {
      case 'link_incident':
        return t('Linked · automatic reply sent')
      case 'take':
        return fill(t('Taken · {name}'), { name: taker })
      case 'route': {
        const member = staff.find((s) => s.id === next.staffId)
        return fill(t('Handed to {name}'), { name: member ? text.firstName(member) : '' })
      }
      case 'canned_reply':
        return t('Explanation sent with the workshop identity link')
      case 'refer_tenant':
        return fill(t('Referred to {name} with a copy kept'), { name: text.name({ name: next.tenantName, nameAr: next.tenantNameAr }) })
      case 'approve':
        return next.what === 'deploy' ? t('Deployment approved') : t('Refund approved')
    }
  }
}

function TicketsBody({ data }: { data: CrTicketBoard }) {
  const { t } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const words = useCrTicketsText()
  const say = useUndoToast()
  const holderOf = useTicketHolder(data.staff)
  const outcomeOf = useTicketOutcomeText(data.staff)
  const { ticketAct, distribute, setRule } = useTicketsGroupActions()
  const [tab, setTab] = useState<CrRequesterKind>('tenant')
  const [filter, setFilter] = useState<TicketFilter>('all')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [distributed, setDistributed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  /* Only the demo store takes a new ticket today (as on the home page). */
  const canCreateTicket = controlRoomApi.mode === 'demo'
  const now = Date.now()

  const isOpen = (k: CrTicketRow) => k.status !== 'resolved'
  const isUnowned = (k: CrTicketRow) => isOpen(k) && k.assigneeId === null && k.assigneeName === null
  const isMine = (k: CrTicketRow) => isOpen(k) && k.assigneeName === userName
  const nearSla = (k: CrTicketRow) => isOpen(k) && new Date(k.slaDueAt).getTime() - now <= SLA_WARNING_MS
  /* A ticket resolved by a step taken this session stays on the board with
   * its outcome until Undo or the next visit. */
  const onBoard = (item: CrTicketListItem) => isOpen(item.ticket) || item.outcome !== null
  const matches: Record<TicketFilter, (k: CrTicketRow) => boolean> = { all: isOpen, mine: isMine, unowned: isUnowned, sla: nearSla }

  const inTab = data.items.filter((item) => item.ticket.requesterKind === tab)
  const cards = [
    { key: 'all' as const, label: t('Open'), value: inTab.filter((i) => isOpen(i.ticket)).length },
    { key: 'mine' as const, label: t('Mine'), value: inTab.filter((i) => isMine(i.ticket)).length },
    { key: 'unowned' as const, label: t('No owner'), value: inTab.filter((i) => isUnowned(i.ticket)).length, attention: true },
    { key: 'sla' as const, label: t('Near their SLA'), value: inTab.filter((i) => nearSla(i.ticket)).length, attention: true },
  ]
  const rows = inTab.filter((item) => onBoard(item) && (filter === 'all' || matches[filter](item.ticket) || item.outcome !== null))
  const unowned = data.items.filter((i) => isUnowned(i.ticket)).length

  const act = async (item: CrTicketListItem, next: CrTicketNextAction) => {
    setBusy(item.ticket.id)
    try {
      const done = await ticketAct.mutateAsync({ ticketId: item.ticket.id, actor: { name: userName } })
      say(`${item.ticket.code} · ${outcomeOf(next, userName)}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    } finally {
      setBusy(null)
    }
  }

  const distributeAll = async () => {
    try {
      const done = await distribute.mutateAsync()
      const parts = done.assigned.map(({ staffId, count }) => {
        const member = data.staff.find((s) => s.id === staffId)
        return `${member ? text.firstName(member) : staffId} ${count}`
      })
      const total = done.assigned.reduce((sum, a) => sum + a.count, 0)
      setDistributed(true)
      say([fill(t('{count} tickets distributed'), { count: total }), ...parts].join(' · '), async () => {
        await done.undo()
        setDistributed(false)
      })
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const flipRule = async (key: CrTicketBoard['rules'][number]['key'], enabled: boolean) => {
    try {
      const done = await setRule.mutateAsync({ key, enabled })
      say(`${words.rule(key).title} · ${enabled ? t('On') : t('Off')}`, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  /** «تحويل للهندسة» / «تحويل لنجاح العملاء» — the hand-over names the team it
   *  goes to; an unlisted target keeps the plain word. */
  const routeLabel = (staffId: string): string => {
    const member = data.staff.find((s) => s.id === staffId)
    if (member?.role === 'engineering') return t('Hand to engineering')
    if (member?.role === 'success') return t('Hand to customer success')
    return words.actionLabel('route')
  }

  /* «افتح»: the most urgent open ticket. */
  const urgent = [...data.items]
    .filter((i) => isOpen(i.ticket))
    .sort((a, b) => a.ticket.priority.localeCompare(b.ticket.priority) || Date.parse(a.ticket.slaDueAt) - Date.parse(b.ticket.slaDueAt))[0]
  const urgentHref = urgent ? crHref('ticket', urgent.ticket.id) : null

  const newTicket = canCreateTicket ? (
    <Button variant="primary" onClick={() => setDrawerOpen(true)}>
      <Icon name="Plus" size={18} />
      {t('New ticket')}
    </Button>
  ) : undefined

  return (
    <>
      <TicketsHeader action={newTicket ? <span className="hidden desktop:inline-flex">{newTicket}</span> : undefined} />

      <Tabs variant="pill" value={tab} onChange={(id) => setTab(id as CrRequesterKind)} className="flex flex-col gap-4 desktop:gap-5">
        <TabList label={t('View')}>
          {TABS.map((kind) => (
            <Tab key={kind} id={kind}>
              {kind === 'tenant' ? t('Tenants') : kind === 'individual' ? t('Individuals') : t('Internal')}
            </Tab>
          ))}
        </TabList>

        {TABS.map((kind) => (
          <TabPanel key={kind} id={kind} className="flex flex-col gap-4 desktop:gap-5">
            <CrFilterCards label={t('Filter')} cards={cards} value={filter} onChange={setFilter} />

            <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
              <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
                {unowned > 0 && !suggestionDismissed ? (
                  <AiSuggestionCard
                    action={distributed ? undefined : { label: fill(t('Distribute {count}'), { count: unowned }), onClick: () => void distributeAll() }}
                    onDismiss={() => setSuggestionDismissed(true)}
                  >
                    <span className="flex flex-col gap-1">
                      <span>{fill(t('{count} tickets have no owner. Distribute them by skill and current load.'), { count: unowned })}</span>
                      {distributed ? (
                        <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold">
                          <Icon name="Check" size={16} />
                          {t('Done')}
                        </span>
                      ) : null}
                    </span>
                  </AiSuggestionCard>
                ) : null}

                <CrPanel title={t('Tickets')}>
                  {rows.length ? (
                    rows.map((item) => {
                      const k = item.ticket
                      const holder = holderOf(k)
                      const who = text.name({ name: k.requesterName, nameAr: k.requesterNameAr })
                      const next = item.next
                      const amount = next?.kind === 'approve' && next.amountHalalas !== null ? formatHalalas(next.amountHalalas, { bare: true }) : undefined
                      /* An internal line carries what it waits on (the
                       * approval, the deployment), not a priority chip;
                       * the other tabs carry the priority, P1 solid. */
                      const chip =
                        k.requesterKind === 'internal'
                          ? next?.kind === 'approve'
                            ? next.what === 'deploy'
                              ? { label: t('Deploy'), tone: 'progress' as const }
                              : { label: t('Approval'), tone: 'attention' as const }
                            : undefined
                          : { label: k.priority, tone: k.priority === 'P1' ? ('hot' as const) : k.priority === 'P3' ? ('neutral' as const) : ('attention' as const) }
                      return (
                        <TicketLine
                          key={k.id}
                          to={crHref('ticket', k.id)}
                          title={`${k.code} · ${who}`}
                          subtitle={[
                            `«${k.subject}»`,
                            text.channel(k.channel),
                            holder ?? t('No owner'),
                            isOpen(k) ? words.slaClock(k.slaDueAt, now) : words.ticketStatus(k.status),
                          ].join(' · ')}
                          chip={chip}
                          value={amount}
                          action={
                            next && !item.outcome
                              ? {
                                  label:
                                    next.kind === 'route'
                                      ? routeLabel(next.staffId)
                                      : words.actionLabel(next.kind, next.kind === 'approve' ? next.what : undefined),
                                  busy: busy === k.id,
                                  onClick: () => void act(item, next),
                                }
                              : undefined
                          }
                          outcome={next && item.outcome ? outcomeOf(next, item.outcome.assigneeName ?? userName) : undefined}
                        />
                      )
                    })
                  ) : (
                    <p className="m-0 border-t border-border py-4 text-sm text-muted">{t('Nothing here right now.')}</p>
                  )}
                </CrPanel>
              </div>

              <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
                <CrPanel title={t('SLAs')}>
                  {PRIORITIES.map((p) => (
                    <CrStatRow key={p} label={text.priority(p)} value={words.slaSpan(SLA_HOURS[p])} />
                  ))}
                </CrPanel>

                <CrPanel title={t('Automatic distribution')}>
                  {data.rules.map((r) => {
                    const label = words.rule(r.key)
                    return (
                      <div key={r.key} className="flex min-h-14 items-center gap-2.5 border-t border-border">
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="text-sm font-semibold text-heading">{label.title}</span>
                          {label.caption ? <span className="text-xs text-muted">{label.caption}</span> : null}
                        </span>
                        <Toggle
                          on={r.enabled}
                          label={label.title}
                          onToggle={() => void flipRule(r.key, !r.enabled)}
                        />
                      </div>
                    )
                  })}
                </CrPanel>

                {urgent && urgentHref ? (
                  <CrPanel title={t('Quick open')}>
                    <CrLinkRow
                      to={urgentHref}
                      title={urgent.ticket.code}
                      caption={`${text.name({ name: urgent.ticket.requesterName, nameAr: urgent.ticket.requesterNameAr })} · ${urgent.ticket.priority}`}
                    />
                  </CrPanel>
                ) : null}
              </div>
            </div>
          </TabPanel>
        ))}
      </Tabs>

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

/** A ticket line: `CrActionRow`'s layout with the code as the link into the
 *  ticket. Kept here rather than widening the shared row, which has no link. */
function TicketLine({
  to,
  title,
  subtitle,
  chip,
  value,
  action,
  outcome,
}: {
  to: string | null
  title: string
  subtitle: string
  chip?: { label: string; tone: 'neutral' | 'attention' | 'hot' | 'progress' }
  value?: string
  action?: { label: string; onClick: () => void; busy?: boolean }
  outcome?: string
}) {
  return (
    <div className="flex min-h-[60px] flex-wrap items-center gap-2.5 border-t border-border py-2">
      <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          {to ? (
            <Link to={to} className={cn('rounded-sm text-sm font-semibold text-heading no-underline hover:text-link', FOCUS)}>
              {title}
            </Link>
          ) : (
            <span className="text-sm font-semibold text-heading">{title}</span>
          )}
          {chip ? <StatusChip tone={chip.tone}>{chip.label}</StatusChip> : null}
        </span>
        <span className="text-xs text-muted">{subtitle}</span>
      </span>
      {value ? (
        <span dir="ltr" className="font-mono text-sm font-semibold text-heading">
          {value}
        </span>
      ) : null}
      {outcome ? (
        <span role="status" className="inline-flex items-center gap-1 text-[13px] font-semibold text-blue-ink">
          <Icon name="Check" size={16} />
          {outcome}
        </span>
      ) : action ? (
        <button
          type="button"
          onClick={action.onClick}
          disabled={action.busy}
          aria-busy={action.busy || undefined}
          className={cn(
            'inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-salis-blue bg-salis-blue px-3.5 text-[13px] font-semibold text-white',
            'transition-[filter] duration-200 hover:brightness-[.96] active:brightness-[.92] disabled:cursor-progress disabled:opacity-70',
            FOCUS,
          )}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  )
}
