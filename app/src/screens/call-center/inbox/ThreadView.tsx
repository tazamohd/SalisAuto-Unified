import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { InboxChannel, InboxConversation } from '@contract'
import { PORTAL_MESSAGE_MAX } from '@contract/rules/reviews'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { useEntity } from '@/data/useCollection'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { chatApi, type CallLogRow, type ChatThreadDetail } from '@/data/repository'
import { inboxApi, portalInboxApi, type StaffPortalMessageList } from '@/data/repository/apis-inbox'
import { repositoryMessage } from '@/screens/registry/writes'
import { CALL_DIRECTION_LABEL, CALL_DISPOSITION_LABEL, CALL_STATUS_LABEL } from '../call-log'
import { Owner } from './ConversationList'
import { QuickReplies } from './QuickReplies'
import { CALL_TONE, ChannelChip, KEYS, POLL_MS, When, isMissedCall, useInboxCustomer, useWriteFailed, type Selected } from './shared'

/** The longest message the chat accepts. */
const CHAT_MESSAGE_MAX = 4000

export function ThreadPane({ selected, conversation }: { selected: Selected; conversation: InboxConversation | undefined }) {
  /* Keyed by the conversation, so switching customers remounts the thread and
   * its composer: a reply drafted for one customer is never left in the box
   * with `onSend` now pointing at another. */
  if (selected.channel === 'chat') return <ChatThread key={selected.key} threadId={selected.id} conversation={conversation} />
  if (selected.channel === 'portal') return <PortalThread key={selected.key} customerId={selected.id} conversation={conversation} />
  return <CallRecord key={selected.key} callId={selected.id} />
}

const LINK_BUTTON =
  'inline-flex h-11 items-center gap-2 rounded border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

function ThreadShell({
  title,
  channel,
  missed,
  phone,
  status,
  actions,
  children,
  composer,
}: {
  title: string
  channel: InboxChannel
  missed?: boolean
  phone: string | null | undefined
  status?: ReactNode
  actions?: ReactNode
  children: ReactNode
  composer?: ReactNode
}) {
  const { t } = usePreferences()
  return (
    <Card padded dense className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="m-0 flex flex-wrap items-baseline gap-x-2 text-base font-bold text-heading">
            <bdi>{title}</bdi>
            {phone ? (
              <span dir="ltr" className="font-mono text-xs font-normal text-muted">
                {phone}
              </span>
            ) : null}
          </h2>
          <span className="flex flex-wrap items-center gap-1.5">
            <ChannelChip channel={channel} missed={missed} />
            {status}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {phone ? (
            <a href={`tel:${phone.replace(/\s+/g, '')}`} className={LINK_BUTTON}>
              <Icon name="Phone" size={16} />
              {t('Call')}
            </a>
          ) : null}
          {actions}
        </div>
      </div>
      {children}
      {composer}
    </Card>
  )
}

function MessageList({
  messages,
}: {
  messages: readonly { id: string; mine: boolean; author: string; body: string; at: string | null }[]
}) {
  const { t } = usePreferences()
  const log = useRef<HTMLDivElement>(null)
  const newest = messages.at(-1)?.id
  /* The newest message is the last one, so the box opens at its end. */
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [newest])
  if (messages.length === 0) {
    return <p className="m-0 text-sm text-muted">{t('No messages in this conversation yet.')}</p>
  }
  return (
    <div
      ref={log}
      role="log"
      tabIndex={0}
      aria-label={t('Messages')}
      className="max-h-[480px] min-h-[260px] overflow-y-auto rounded-lg bg-page p-3 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-salis-blue"
    >
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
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
            <p dir="auto" className="m-0 whitespace-pre-wrap text-start text-[15px] leading-6 text-body">{message.body}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The reply box, under the workshop's quick replies. Send is blue-filled as
 *  Inbox.dc.html draws it: a reply is routine work, and the Inbox keeps orange
 *  for the unread and awaiting marks. */
function Composer({
  onSend,
  disabledReason,
  maxLength,
  customerId,
}: {
  onSend: (body: string) => Promise<unknown>
  disabledReason: string | null
  maxLength: number
  customerId: string
}) {
  const { t, language } = usePreferences()
  const toast = useToast()
  const failed = useWriteFailed()
  const client = useQueryClient()
  const customer = useInboxCustomer(customerId)
  const box = useRef<HTMLTextAreaElement>(null)
  const [body, setBody] = useState('')
  const send = useMutation({
    mutationFn: () => onSend(body.trim()),
    onSuccess: () => {
      setBody('')
      toast.show({ title: t('Reply sent') })
      void client.invalidateQueries({ queryKey: KEYS.all })
    },
    onError: failed,
  })
  if (disabledReason) return <p className="m-0 text-[13px] text-muted">{t(disabledReason)}</p>
  const pick = (text: string) => {
    setBody((typed) => (typed.trim() ? `${typed.trimEnd()}\n${text}` : text).slice(0, maxLength))
    box.current?.focus()
  }
  return (
    <div className="flex flex-col gap-2">
      <QuickReplies language={customer.data?.language ?? (language === 'ar' ? 'ar' : 'en')} onPick={pick} />
      <label htmlFor="inbox-reply" className="text-sm font-semibold text-heading">
        <Bilingual en="Message" inline />
      </label>
      <div className="flex items-end gap-2">
        <Textarea
          ref={box}
          id="inbox-reply"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={2}
          maxLength={maxLength}
          placeholder={t('Write a reply…')}
          className="min-w-0 flex-1"
        />
        <Button
          variant="secondary"
          loading={send.isPending}
          disabled={!body.trim()}
          onClick={() => send.mutate()}
          className="h-12 border-salis-blue bg-salis-blue text-white hover:border-salis-blue hover:bg-salis-blue hover:brightness-[.96] disabled:border-border disabled:bg-chip disabled:text-muted"
        >
          <Icon name="Send" size={16} className="rtl:-scale-x-100" />
          {t('Send reply')}
        </Button>
      </div>
    </div>
  )
}

const CLOSED = 'This conversation is closed; reopen it to reply.'

/** Closing, reopening and taking over: the same three on a chat and a portal
 *  conversation. */
function ThreadActions({
  conversation,
  open,
  canReply,
  canClose,
  onToggle,
}: {
  conversation: InboxConversation | undefined
  open: boolean
  canReply: boolean
  canClose: boolean
  onToggle: () => Promise<unknown>
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const failed = useWriteFailed()
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: KEYS.all })
  const toggle = useMutation({ mutationFn: onToggle, onSuccess: refresh, onError: failed })
  const take = useMutation({
    mutationFn: () => inboxApi!.takeOver(conversation!.channel, conversation!.id),
    onSuccess: () => {
      toast.show({ title: t('This conversation is now yours') })
      void refresh()
    },
    onError: failed,
  })
  return (
    <>
      {canReply && open && conversation?.ownerId && !conversation.mine ? (
        <Button variant="secondary" loading={take.isPending} onClick={() => take.mutate()}>
          <Icon name="UserCheck" size={16} />
          {t('Take over')}
        </Button>
      ) : null}
      {canClose ? (
        <Button variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate()}>
          {t(open ? 'Close conversation' : 'Reopen conversation')}
        </Button>
      ) : null}
    </>
  )
}

function Reading() {
  return (
    <Card>
      <Loading label="Reading the conversation…" rows={3} />
    </Card>
  )
}

function Unread({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t, rtl } = usePreferences()
  return (
    <Card>
      <ErrorState title={t('Could not read the conversation')} description={error ? repositoryMessage(error, t, rtl) : undefined} onRetry={onRetry} />
    </Card>
  )
}

function ChatThread({ threadId, conversation }: { threadId: string; conversation: InboxConversation | undefined }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const thread = useQuery<ChatThreadDetail>({
    queryKey: ['inbox', 'chat-thread', threadId],
    queryFn: () => chatApi!.thread(threadId),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })
  const customer = useInboxCustomer(thread.data?.customerId)

  if (chatApi === null) {
    return (
      <Card padded>
        <EmptyState icon="MessageSquare" title="Conversations are not available in this demo" description="They are kept on the workshop's server, which this build is not connected to." />
      </Card>
    )
  }
  if (thread.isLoading) return <Reading />
  if (thread.error || !thread.data) return <Unread error={thread.error} onRetry={() => void thread.refetch()} />
  const view = thread.data
  const open = view.status === 'open'
  return (
    <ThreadShell
      title={view.customerName ?? '—'}
      channel="chat"
      phone={customer.data?.phone}
      status={
        <>
          <StatusChip tone={open ? 'progress' : 'neutral'}>{t(open ? 'Open' : 'Closed')}</StatusChip>
          {conversation?.ownerId ? <Owner row={conversation} /> : null}
          <bdi className="text-[13px] text-muted">{view.subject}</bdi>
        </>
      }
      actions={
        <ThreadActions
          conversation={conversation}
          open={open}
          canReply={can('callcenter', 'c')}
          canClose={can('callcenter', 'e')}
          onToggle={() => chatApi!.setStatus(view.id, open ? 'closed' : 'open')}
        />
      }
      composer={
        <Composer
          customerId={view.customerId}
          maxLength={CHAT_MESSAGE_MAX}
          disabledReason={!can('callcenter', 'c') ? 'Replying needs the call-centre create permission.' : open ? null : CLOSED}
          onSend={(body) => chatApi!.reply(view.id, body)}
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

/** Tells the server how far this reader has read, once for each newest
 *  message put on screen. */
function useMarkRead(customerId: string, newestId: string | undefined, unread: number) {
  const client = useQueryClient()
  const told = useRef<string>(undefined)
  const [attempt, setAttempt] = useState(0)
  const retry = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(retry.current), [])
  useEffect(() => {
    if (!newestId || unread === 0 || told.current === newestId || inboxApi === null) return
    told.current = newestId
    inboxApi.read(customerId, newestId).then(
      () => void client.invalidateQueries({ queryKey: KEYS.all, predicate: ({ queryKey }) => queryKey[1] === KEYS.list[1] || queryKey[1] === KEYS.one[1] }),
      /* The badge stays. The next poll brings the same message and count, which
       * would not run this again, so the retry is asked for here. */
      () => {
        told.current = undefined
        window.clearTimeout(retry.current)
        retry.current = window.setTimeout(() => setAttempt((n) => n + 1), POLL_MS)
      },
    )
  }, [client, customerId, newestId, unread, attempt])
}

function PortalThread({ customerId, conversation }: { customerId: string; conversation: InboxConversation | undefined }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const thread = useQuery<StaffPortalMessageList>({
    queryKey: ['inbox', 'portal-thread', customerId],
    queryFn: () => portalInboxApi!.messages(customerId),
    enabled: portalInboxApi !== null && can('crm', 'v'),
    refetchInterval: POLL_MS,
  })
  const customer = useInboxCustomer(customerId)
  const latest = thread.data?.messages[0]
  useMarkRead(customerId, latest?.id, conversation?.unread ?? 0)

  if (portalInboxApi === null) {
    return (
      <Card padded>
        <EmptyState icon="Globe" title="Conversations are not available in this demo" description="They are kept on the workshop's server, which this build is not connected to." />
      </Card>
    )
  }
  if (!can('crm', 'v')) {
    return (
      <Card padded>
        <EmptyState icon="Globe" title="Portal messages are not available" description="Your role cannot read customers' portal messages." />
      </Card>
    )
  }
  if (thread.isLoading) return <Reading />
  if (thread.error || !thread.data) return <Unread error={thread.error} onRetry={() => void thread.refetch()} />
  const messages = [...thread.data.messages].reverse()
  const waiting = latest?.authorKind === 'customer'
  const open = conversation?.open ?? true
  return (
    <ThreadShell
      title={latest?.customerName ?? conversation?.customerName ?? customer.data?.name ?? '—'}
      channel="portal"
      phone={customer.data?.phone}
      status={
        <>
          {!open ? (
            <StatusChip tone="neutral">{t('Closed')}</StatusChip>
          ) : latest ? (
            <StatusChip tone={waiting ? 'attention' : 'neutral'}>{t(waiting ? 'Awaiting reply' : 'Replied')}</StatusChip>
          ) : null}
          {conversation?.ownerId ? <Owner row={conversation} /> : null}
        </>
      }
      actions={
        <ThreadActions
          conversation={conversation}
          open={open}
          canReply={can('crm', 'c')}
          canClose={can('crm', 'e') && conversation !== undefined && latest !== undefined}
          onToggle={() => (open ? inboxApi!.close(customerId, latest!.id) : inboxApi!.reopen(customerId))}
        />
      }
      composer={
        <Composer
          customerId={customerId}
          maxLength={PORTAL_MESSAGE_MAX}
          disabledReason={!can('crm', 'c') ? 'Replying in the portal needs the CRM create permission.' : open ? null : CLOSED}
          onSend={(body) =>
            portalInboxApi!.reply({
              body,
              customerId,
              ...(latest?.feedbackId ? { feedbackId: latest.feedbackId } : {}),
              ...(latest?.jobCardId ? { jobCardId: latest.jobCardId } : {}),
            })
          }
        />
      }
    >
      {thread.data.truncated ? <p className="m-0 text-xs text-muted">{t('Only the newest messages are shown.')}</p> : null}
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

function CallRecord({ callId }: { callId: string }) {
  const { t } = usePreferences()
  const call = useEntity('callLogs', callId)
  if (call.isLoading) return <Reading />
  if (call.error && call.error.code !== 'not_found') return <Unread error={call.error} onRetry={() => void call.refetch()} />
  const row: CallLogRow | undefined = call.data
  if (!row) {
    return (
      <Card padded>
        <EmptyState icon="PhoneOff" title="This call is not on record" description="Open the call log to find the call." />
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
  if (row.followUpDue) facts.push({ en: row.status === 'resolved' ? 'Follow-up was due' : 'Follow-up due', value: <span dir="ltr" className="font-mono">{row.followUpDue}</span> })
  return (
    <ThreadShell
      title={row.customerName || row.phone}
      channel="call"
      missed={isMissedCall({ call: row })}
      phone={row.phone}
      status={
        <>
          <StatusChip tone={CALL_TONE[row.status]}>{t(CALL_STATUS_LABEL[row.status])}</StatusChip>
          <MonoId id={row.code} />
        </>
      }
      actions={
        <Link
          to="/call-center"
          className={LINK_BUTTON}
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

