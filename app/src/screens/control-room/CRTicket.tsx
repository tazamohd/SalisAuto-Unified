import { useState, type FormEvent, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { AiSuggestionCard } from '@/components/ui/AiSuggestionCard'
import { BackLink } from '@/components/ui/BackLink'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { RepositoryError } from '@/data/repository'
import { SLA_HOURS } from '@/data/repository/apis-control-room'
import type { CrStaffRow, CrTicketDetail, CrTicketEvent, CrTicketMessage } from '@/data/repository/rows-control-room'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useTicketHolder } from './CRTickets'
import { isNotServed, useControlRoomTicket, useTicketsGroupActions } from './data'
import { crHref } from './nav'
import { CrLinkRow, CrPanel, CrStatRow, useUndoToast } from './parts'
import { fill, useCrText, useCrTicketsText } from './text'

/** «التذكرة» — one ticket (CRTicket.Web / .iOS): the conversation on its
 *  channel, the reply box, and beside it the ticket, its tenant and the
 *  records it opens.
 *
 *  When an open incident looks like the cause, the suggestion offers the
 *  link. A reply goes to the requester or stays an internal note; «إرسال
 *  وحل» resolves the ticket with it. Every write raises the toast with Undo.
 *  Reached from a line in «التذاكر»; the back link and the phone's app-bar
 *  arrow both go to that list through the nav model. */
export function CRTicket() {
  const { t } = usePreferences()
  const { id = '' } = useParams()
  const ticket = useControlRoomTicket(id)

  if (ticket.isPending) {
    return (
      <>
        <TicketHeader title={t('Ticket')} />
        <Card className="p-6">
          <Loading label={t('Reading the ticket…')} />
        </Card>
      </>
    )
  }

  if (ticket.isError) {
    const missing = ticket.error instanceof RepositoryError && ticket.error.code === 'not_found'
    return (
      <>
        <TicketHeader title={t('Ticket')} />
        <Card className="p-4">
          {isNotServed(ticket.error) ? (
            <EmptyState
              icon="Server"
              title={t('This server does not serve platform tickets yet')}
              description={t('Tickets, their owners and their SLAs are read from the platform API. Nothing is shown here rather than invented tickets.')}
            />
          ) : missing ? (
            <EmptyState icon="Search" title={t('This ticket was not found')} description={t('It may have been removed, or the link is wrong.')} />
          ) : (
            <ErrorState title={t('Could not read the ticket')} onRetry={() => void ticket.refetch()} />
          )}
        </Card>
      </>
    )
  }

  return <TicketBody data={ticket.data} />
}

function TicketHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  const back = crHref('tickets')
  return (
    <>
      {back ? (
        <span className="hidden desktop:inline-flex">
          <BackLink to={back} label="Tickets" />
        </span>
      ) : null}
      <PageHeader title={title} subtitle={subtitle} />
    </>
  )
}

/** «قبل 4 د» — how long ago, coarse. */
function useAgo() {
  const { t, language } = usePreferences()
  return (iso: string | null): string => {
    if (!iso) return t('Never')
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
    if (minutes < 60) return fill(t('{minutes} min ago'), { minutes })
    if (minutes < 24 * 60) return fill(t('{hours} h ago'), { hours: Math.floor(minutes / 60) })
    return formatDate(iso, language)
  }
}

function TicketBody({ data }: { data: CrTicketDetail }) {
  const { t } = usePreferences()
  const { userName } = useSession()
  const text = useCrText()
  const words = useCrTicketsText()
  const say = useUndoToast()
  const ago = useAgo()
  const holderOf = useTicketHolder(data.staff)
  const { link, reply } = useTicketsGroupActions()
  const [suggestionDismissed, setSuggestionDismissed] = useState(false)
  const [internal, setInternal] = useState(false)
  /* A ticket inside (or suggested into) an incident opens with the resolution
   * draft ready, as the design prepares it; any other ticket starts empty. */
  const [body, setBody] = useState(() =>
    data.incident || data.suggestedIncident
      ? t('All 64 invoices have been sent to ZATCA now. We apologise for the delay, and we will send you the incident summary.')
      : '',
  )
  const [error, setError] = useState<string | null>(null)

  const k = data.ticket
  const open = k.status !== 'resolved'
  const who = text.name({ name: k.requesterName, nameAr: k.requesterNameAr })
  const holder = holderOf(k)
  const incidentHref = data.incident ? crHref('incident', data.incident.id) : null
  const tenantHref = data.tenant ? crHref('tenant', data.tenant.id) : null

  const linkIncident = async () => {
    const incident = data.suggestedIncident
    if (!incident) return
    try {
      const done = await link.mutateAsync({ ticketId: k.id, incidentId: incident.id })
      say(fill(t('Linked to {code}'), { code: incident.code }), done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const send = async (resolve: boolean) => {
    if (!body.trim()) return setError(t('Write the reply first.'))
    setError(null)
    try {
      const done = await reply.mutateAsync({ ticketId: k.id, reply: { body, internal, resolve }, actor: { name: userName } })
      say(
        resolve
          ? fill(t('{code} resolved · reply added'), { code: k.code })
          : internal
            ? t('Internal note added')
            : t('Reply added to the conversation'),
        done.undo,
      )
      setBody('')
    } catch {
      setError(t('The reply was not added. Try again.'))
    }
  }

  /** A prepared paragraph added to what is already typed. */
  const insert = (paragraph: string) => setBody((current) => (current.trim() ? `${current.trimEnd()}\n\n${paragraph}` : paragraph))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void send(false)
  }

  return (
    <>
      <TicketHeader
        title={k.code}
        subtitle={[who, `«${k.subject}»`, k.priority, open ? words.slaClock(k.slaDueAt) : words.ticketStatus(k.status)].join(' · ')}
      />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          {data.suggestedIncident && !suggestionDismissed ? (
            <AiSuggestionCard action={{ label: t('Link to incident'), onClick: () => void linkIncident() }} onDismiss={() => setSuggestionDismissed(true)}>
              {fill(t('This ticket is part of incident {code}. Link it so its updates reach this ticket and it resolves with it.'), {
                code: data.suggestedIncident.code,
              })}
            </AiSuggestionCard>
          ) : null}

          <CrPanel title={fill(t('Conversation · {channel}'), { channel: text.channel(k.channel) })}>
            <ol className="m-0 flex list-none flex-col gap-2.5 border-t border-border p-0 pt-3">
              {data.messages.map((m) => (
                <MessageLine key={m.id} message={m} staff={data.staff} />
              ))}
            </ol>
          </CrPanel>

          {open ? (
            <CrPanel title={t('Reply')}>
              <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border pt-3">
                <ChipGroup label={t('Kind of reply')}>
                  <Chip
                    label={k.requesterKind === 'tenant' ? t('Reply to the tenant') : t('Reply to the requester')}
                    selected={!internal}
                    onToggle={() => setInternal(false)}
                  />
                  <Chip label={t('Internal note')} selected={internal} onToggle={() => setInternal(true)} />
                </ChipGroup>
                <Textarea
                  aria-label={t('Reply text')}
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  invalid={error !== null}
                  maxLength={4000}
                />
                {internal ? null : (
                  <div className="flex flex-wrap gap-2">
                    {data.incident ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => insert(fill(t('An update on {code}: we are working on it and will tell you as soon as it is resolved.'), { code: data.incident?.code ?? '' }))}
                      >
                        {t('Incident update')}
                      </Button>
                    ) : null}
                    {k.requesterKind === 'tenant' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => insert(t('To look into this we need support access to your account for 30 minutes. The owner approves it, a clear banner shows while it is on, and it is recorded in your log.'))}
                      >
                        {t('Ask for support access')}
                      </Button>
                    ) : null}
                    <Button variant="outline" size="sm" onClick={() => insert(t('These are the steps to follow:'))}>
                      {t('Explain the steps')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => insert(t('How did we do? Your rating helps us improve.'))}>
                      {t('Ask for a rating')}
                    </Button>
                  </div>
                )}
                {error ? (
                  <p role="alert" className="m-0 text-sm font-semibold text-orange-ink">
                    {error}
                  </p>
                ) : null}
                <div className="flex flex-wrap justify-end gap-2">
                  {internal ? (
                    <Button type="submit" variant="primary" loading={reply.isPending}>
                      {t('Add note')}
                    </Button>
                  ) : (
                    <>
                      <Button type="submit" variant="outline" loading={reply.isPending}>
                        {t('Send and keep open')}
                      </Button>
                      <Button variant="primary" loading={reply.isPending} onClick={() => void send(true)}>
                        {t('Send and resolve')}
                      </Button>
                    </>
                  )}
                </div>
              </form>
            </CrPanel>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Ticket')}>
            <CrStatRow label={t('Priority')} value={k.priority} mono />
            <CrStatRow label={t('SLA')} value={open ? words.slaClock(k.slaDueAt) : words.ticketStatus(k.status)} />
            <CrStatRow label={t('Status')} value={words.ticketStatus(k.status)} />
            <CrStatRow label={t('Handled by')} value={holder ?? t('No owner')} />
            <CrStatRow label={t('Channel')} value={text.channel(k.channel)} />
            {data.incident ? <CrStatRow label={t('Linked incident')} value={data.incident.code} mono /> : null}
          </CrPanel>

          {data.tenant ? (
            <CrPanel title={t('Tenant details')}>
              <CrStatRow
                label={t('Name')}
                value={[text.name(data.tenant), data.tenant.city ? text.name({ name: data.tenant.city, nameAr: data.tenant.cityAr }) : null].filter(Boolean).join(' · ')}
              />
              <CrStatRow label={t('Subscription plan')} value={text.plan(data.tenant.plan)} />
              <CrStatRow label={t('Users')} value={data.tenant.users.active.toLocaleString('en-US')} mono />
              <CrStatRow label={t('Last sign-in')} value={ago(data.tenant.lastActiveAt)} />
            </CrPanel>
          ) : null}

          {incidentHref || tenantHref ? (
            <CrPanel title={t('Quick open')}>
              {incidentHref && data.incident ? (
                <CrLinkRow
                  to={incidentHref}
                  title={fill(t('Incident {code}'), { code: data.incident.code })}
                  caption={fill(t('{count} tenants affected'), { count: data.incident.affectedTenants })}
                />
              ) : null}
              {tenantHref ? <CrLinkRow to={tenantHref} title={t('Tenant profile')} caption={t('Subscription, users and history')} /> : null}
            </CrPanel>
          ) : null}

          {data.tenant ? (
            <CrPanel title={t('Support access')}>
              <p className="m-0 border-t border-border pt-2.5 text-sm text-muted">
                {t('Needs the tenant owner’s permission · 30 minutes · they see a clear banner and it is recorded in their log.')}
              </p>
            </CrPanel>
          ) : null}
        </div>
      </div>
    </>
  )
}

/** One line of the conversation. The requester on one side, the team on the
 *  other, an internal note marked as such, a system event as a quiet line. */
function MessageLine({ message, staff }: { message: CrTicketMessage; staff: readonly CrStaffRow[] }) {
  const { t } = usePreferences()
  const text = useCrText()
  const event = useEventText(staff)
  const when = text.clock(message.at)

  if (message.author === 'system' && message.event) {
    return (
      <li className="flex justify-center">
        <span className="rounded-pill bg-chip px-3 py-1 text-xs text-muted">
          {`${t('System')} · ${when} · ${event(message.event)}`}
        </span>
      </li>
    )
  }

  const name = message.name ? text.name({ name: message.name, nameAr: message.nameAr }) : ''
  const fromTeam = message.author !== 'requester'
  return (
    <li className={cn('flex', fromTeam ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'flex max-w-[min(560px,90%)] flex-col gap-1 rounded-lg border px-3.5 py-2.5',
          message.author === 'requester' && 'border-border bg-card',
          message.author === 'staff' && 'border-blue-tint-border bg-blue-tint',
          message.author === 'note' && 'border-dashed border-border-strong bg-chip',
        )}
      >
        <span className="text-xs font-semibold text-muted">
          {message.author === 'note' ? `${fill(t('Internal note · {name}'), { name })} · ${when}` : `${name} · ${when}`}
        </span>
        <span className="whitespace-pre-line text-sm text-body">{message.body}</span>
      </div>
    </li>
  )
}

function useEventText(staff: readonly CrStaffRow[]) {
  const { t } = usePreferences()
  const text = useCrText()
  const words = useCrTicketsText()
  const staffName = (id: string | null) => {
    const member = staff.find((s) => s.id === id)
    return member ? text.name(member) : null
  }
  return (event: CrTicketEvent): string => {
    switch (event.kind) {
      case 'created': {
        const created = fill(t('Ticket created · {priority} · SLA {span}'), { priority: event.priority, span: words.slaSpan(SLA_HOURS[event.priority]) })
        const owner = staffName(event.assigneeId)
        return owner ? `${created} · ${fill(t('assigned to {name}'), { name: owner })}` : created
      }
      case 'linked':
        return fill(t('Linked to {code}'), { code: event.incidentCode })
      case 'routed':
        return fill(t('Handed to {name}'), { name: staffName(event.staffId) ?? '' })
      case 'referred':
        return fill(t('Referred to {name} with a copy kept'), { name: text.name({ name: event.tenantName, nameAr: event.tenantNameAr }) })
      case 'approved':
        return t('Approved')
      case 'resolved':
        return t('Resolved')
    }
  }
}
