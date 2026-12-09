import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { chatApi, type CallLogRow, type ChatThreadDetail } from '@/data/repository'
import { portalInboxApi, type StaffPortalMessageList } from '@/data/repository/apis-inbox'
import { CALL_DIRECTION_LABEL, CALL_DISPOSITION_LABEL, CALL_STATUS_LABEL } from '../call-log'
import { CALL_TONE, ChannelChip, POLL_MS, When, type Channel, type Conversation } from './shared'
import { refusalText } from '@/lib/refusal-text'

export function ThreadPane({
  selected,
  conversation,
  callRow,
}: {
  selected: { channel: Channel; id: string }
  conversation: Conversation | undefined
  callRow: CallLogRow | undefined
}) {
  /* Keyed by the conversation, so switching customers remounts the thread and
   * its composer: a reply drafted for one customer is never left in the box
   * with `onSend` now pointing at another. */
  if (selected.channel === 'chat') return <ChatThread key={`chat:${selected.id}`} threadId={selected.id} />
  if (selected.channel === 'portal') {
    return (
      <PortalThread
        key={`portal:${selected.id}`}
        customerId={selected.id}
        customerName={conversation?.customerName ?? ''}
      />
    )
  }
  return <CallRecord key={`call:${selected.id}`} row={callRow} />
}

function ThreadShell({
  title,
  channel,
  status,
  actions,
  children,
  composer,
}: {
  title: string
  channel: Channel
  status?: ReactNode
  actions?: ReactNode
  children: ReactNode
  composer?: ReactNode
}) {
  return (
    <Card className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="m-0 truncate font-display text-xl font-bold leading-7 text-heading">{title}</h2>
          <span className="flex flex-wrap items-center gap-1.5">
            <ChannelChip channel={channel} />
            {status}
          </span>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className="px-5 py-4">{children}</div>
      {composer ? <div className="border-t border-border px-5 py-4">{composer}</div> : null}
    </Card>
  )
}

function MessageList({
  messages,
}: {
  messages: readonly { id: string; mine: boolean; author: string; body: string; at: string | null }[]
}) {
  const { t } = usePreferences()
  if (messages.length === 0) {
    return <p className="m-0 text-sm text-muted">{t('No messages in this conversation yet.')}</p>
  }
  return (
    <ol
      role="log"
      aria-label={t('Messages')}
      className="m-0 flex max-h-[480px] min-h-[260px] list-none flex-col gap-2 overflow-y-auto rounded-lg bg-page p-3"
    >
      {messages.map((message) => (
        <li
          key={message.id}
          className={cn(
            'flex max-w-[78%] flex-col gap-1 rounded-lg border px-3 py-2.5',
            message.mine ? 'self-end border-blue-tint-border bg-blue-tint' : 'self-start border-border bg-card',
          )}
        >
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span className={cn('text-[13px] font-semibold', message.mine ? 'text-blue-ink' : 'text-heading')}>
              {message.author}
            </span>
            <When at={message.at} />
          </span>
          <p className="m-0 whitespace-pre-wrap text-[15px] leading-6 text-body">{message.body}</p>
        </li>
      ))}
    </ol>
  )
}

/** The reply box. Send is blue-filled as Inbox.dc.html draws it: a reply is
 *  routine work, and the Inbox keeps orange for the unread/awaiting marks. */
function Composer({
  onSend,
  disabledReason,
}: {
  onSend: (body: string) => Promise<boolean>
  disabledReason: string | null
}) {
  const { t } = usePreferences()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  if (disabledReason) {
    return <p className="m-0 text-[13px] text-muted">{t(disabledReason)}</p>
  }
  const send = async () => {
    setBusy(true)
    const ok = await onSend(body.trim())
    setBusy(false)
    if (ok) setBody('')
  }
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="inbox-reply" className="text-sm font-semibold text-heading">
        <Bilingual en="Message" inline />
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          id="inbox-reply"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={4000}
          placeholder={t('Write a reply…')}
          className="min-w-0 flex-1"
        />
        <Button
          variant="secondary"
          loading={busy}
          disabled={!body.trim()}
          onClick={() => void send()}
          className="h-12 border-salis-blue bg-salis-blue text-white hover:border-salis-blue hover:bg-salis-blue hover:brightness-[.96] disabled:border-border disabled:bg-chip disabled:text-muted"
        >
          <Icon name="Send" size={16} className="rtl:-scale-x-100" />
          {t('Send reply')}
        </Button>
      </div>
    </div>
  )
}

function useWrite() {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  return async (work: () => Promise<unknown>, after: () => void, done?: string) => {
    try {
      await work()
      after()
      if (done) toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({ title: t('That did not go through'), description: refusalText(cause, t, rtl), error: true })
      return false
    }
  }
}

function ChatThread({ threadId }: { threadId: string }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const write = useWrite()
  const [busy, setBusy] = useState(false)
  const thread = useQuery<ChatThreadDetail>({
    queryKey: ['inbox', 'chat-thread', threadId],
    queryFn: () => chatApi!.thread(threadId),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: ['inbox'] })

  if (chatApi === null) {
    return (
      <Card padded>
        <EmptyState icon="MessageSquare" title="Chat needs the live API" description="This build has no API, so no conversation is shown." />
      </Card>
    )
  }
  if (thread.isLoading) return <Card><Loading label="Reading the conversation…" rows={3} /></Card>
  if (thread.error || !thread.data) {
    return (
      <Card>
        <ErrorState title={t('Could not read the conversation')} description={thread.error ? refusalText(thread.error, t, rtl) : undefined} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }
  const view = thread.data
  const toggle = async () => {
    setBusy(true)
    await write(() => chatApi!.setStatus(view.id, view.status === 'open' ? 'closed' : 'open'), refresh)
    setBusy(false)
  }
  return (
    <ThreadShell
      title={view.customerName ?? '—'}
      channel="chat"
      status={
        <>
          <StatusChip tone={view.status === 'open' ? 'progress' : 'neutral'}>{t(view.status === 'open' ? 'Open' : 'Closed')}</StatusChip>
          <span className="text-[13px] text-muted">{view.subject}</span>
        </>
      }
      actions={
        can('callcenter', 'e') ? (
          <Button variant="secondary" loading={busy} onClick={() => void toggle()}>
            {t(view.status === 'open' ? 'Close conversation' : 'Reopen conversation')}
          </Button>
        ) : null
      }
      composer={
        <Composer
          disabledReason={
            !can('callcenter', 'c')
              ? 'Replying needs the call-centre create permission.'
              : view.status === 'closed'
                ? 'This conversation is closed; reopen it to reply.'
                : null
          }
          onSend={(body) => write(() => chatApi!.reply(view.id, body), refresh, 'Reply sent')}
        />
      }
    >
      <MessageList
        messages={view.messages.map((m) => ({
          id: m.id,
          mine: m.authorRole !== 'customer',
          author: m.authorName,
          body: m.body,
          at: m.createdAt,
        }))}
      />
    </ThreadShell>
  )
}

function PortalThread({ customerId, customerName }: { customerId: string; customerName: string }) {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const write = useWrite()
  const thread = useQuery<StaffPortalMessageList>({
    queryKey: ['inbox', 'portal-thread', customerId],
    queryFn: () => portalInboxApi!.messages(customerId),
    enabled: portalInboxApi !== null && can('crm', 'v'),
    refetchInterval: POLL_MS,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: ['inbox'] })

  if (portalInboxApi === null || !can('crm', 'v')) {
    return (
      <Card padded>
        <EmptyState icon="Globe" title="Portal messages are not available" description="They are read from the live API with the CRM permission." />
      </Card>
    )
  }
  if (thread.isLoading) return <Card><Loading label="Reading the conversation…" rows={3} /></Card>
  if (thread.error || !thread.data) {
    return (
      <Card>
        <ErrorState title={t('Could not read the conversation')} description={thread.error ? refusalText(thread.error, t, rtl) : undefined} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }
  const messages = [...thread.data.messages].reverse()
  const latest = thread.data.messages[0]
  const waiting = latest?.authorKind === 'customer'
  return (
    <ThreadShell
      title={latest?.customerName ?? (customerName || '—')}
      channel="portal"
      status={<StatusChip tone={waiting ? 'attention' : 'neutral'}>{t(waiting ? 'Awaiting reply' : 'Replied')}</StatusChip>}
      composer={
        <Composer
          disabledReason={can('crm', 'c') ? null : 'Replying in the portal needs the CRM create permission.'}
          onSend={(body) =>
            write(
              () =>
                portalInboxApi!.reply({
                  body,
                  customerId,
                  ...(latest?.feedbackId ? { feedbackId: latest.feedbackId } : {}),
                  ...(latest?.jobCardId ? { jobCardId: latest.jobCardId } : {}),
                }),
              refresh,
              'Reply sent',
            )
          }
        />
      }
    >
      {thread.data.truncated ? (
        <p className="mb-3 mt-0 text-xs text-muted">{t('Only the newest messages are shown.')}</p>
      ) : null}
      <MessageList
        messages={messages.map((m) => ({
          id: m.id,
          mine: m.authorKind === 'staff',
          author: m.authorName,
          body: m.body,
          at: m.createdAt,
        }))}
      />
    </ThreadShell>
  )
}

function CallRecord({ row }: { row: CallLogRow | undefined }) {
  const { t } = usePreferences()
  if (!row) {
    return (
      <Card padded>
        <EmptyState icon="PhoneOff" title="This call is not in the recent list" description="Open the call log to find older calls." />
        <div className="flex justify-center">
          <Link to="/call-center/logs" className="text-sm font-semibold text-link">
            {t('View call logs')}
          </Link>
        </div>
      </Card>
    )
  }
  const facts: { en: string; value: ReactNode }[] = [
    { en: 'Direction', value: t(CALL_DIRECTION_LABEL[row.direction]) },
    { en: 'Disposition', value: t(CALL_DISPOSITION_LABEL[row.disposition]) },
    { en: 'Phone', value: <span dir="ltr" className="font-mono">{row.phone}</span> },
    { en: 'Started', value: <When at={row.startedAt} /> },
    {
      en: 'Duration',
      value: row.durationSeconds === null ? '—' : <span dir="ltr" className="font-mono">{Math.round(row.durationSeconds / 60)} min</span>,
    },
    { en: 'Agent', value: row.agentName || '—' },
  ]
  if (row.followUpDue) facts.push({ en: 'Follow-up due', value: <span dir="ltr" className="font-mono">{row.followUpDue}</span> })
  return (
    <ThreadShell
      title={row.customerName || row.phone}
      channel="call"
      status={
        <>
          <StatusChip tone={CALL_TONE[row.status]}>{t(CALL_STATUS_LABEL[row.status])}</StatusChip>
          <MonoId id={row.code} />
        </>
      }
      actions={
        <Link
          to="/call-center"
          className="inline-flex h-11 items-center gap-1.5 rounded border border-border bg-card px-4 text-sm font-semibold text-body hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue"
        >
          <Icon name="PhoneCall" size={16} />
          {t('Log a call')}
        </Link>
      }
    >
      <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
        {facts.map((fact) => (
          <div key={fact.en} className="flex flex-col gap-1">
            <dt>
              <Bilingual en={fact.en} size="sm" className="text-muted" />
            </dt>
            <dd className="m-0 text-sm font-semibold text-heading">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {row.notes ? <p className="mb-0 mt-4 whitespace-pre-wrap text-[15px] leading-6 text-body">{row.notes}</p> : null}
    </ThreadShell>
  )
}

