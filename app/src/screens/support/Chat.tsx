import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { chatApi, RepositoryError, type ChatThreadDetail, type ChatThreadList } from '@/data/repository'
import { ApiRequiredNotice, CustomerPicker, Note, StatusPill } from '@/screens/marketing/crm-loyalty-ui'

const THREADS_KEY = ['support-chat', 'threads'] as const
/** No push channel exists, so the conversation is re-read on this interval. */
const POLL_MS = 15_000

/** Live Chat (BLK-013 wave 2). Showed an honest `GapCard` naming a `chat`
 *  collection that did not exist.
 *
 *  It now reads `chat_threads` and `chat_messages`
 *  (`server/src/routes/chat.ts`) — a conversation the platform owns, where
 *  every message has a real author (the signed-in user who posted it) and a
 *  server timestamp, and messages are append-only. It deliberately does not
 *  reuse `support_tickets.thread`, which is unvalidated `jsonb` and is shown
 *  on the Support Chat Dashboard only as a count.
 *
 *  **Stated plainly on the screen:**
 *   - There is no real-time transport. The screen polls every 15 seconds.
 *   - Customers cannot write here yet. The server lets a customer read their
 *     own threads through the portal, but the customer role holds no create
 *     grant, so every message is staff-authored.
 *
 *  RBAC: `callcenter` — view `v` (owner, manager, advisor, front desk,
 *  callcenter), start a thread or reply `c` (callcenter), close/reopen `e`. */
export function Chat() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const canPost = can('callcenter', 'c')
  const [selected, setSelected] = useState('')
  const [composing, setComposing] = useState(false)

  const threads = useQuery<ChatThreadList>({
    queryKey: THREADS_KEY,
    queryFn: () => chatApi!.threads(),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="MessageSquare" title={t('Live Chat')} subtitle={t('Conversations with customers')} />
  ) : (
    <PageHeader icon="MessageSquare" title={t('Live Chat')} subtitle={t('Conversations with customers')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  if (chatApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="MessageSquare"
          title="Chat needs the live API"
          description="Conversations are stored on the server with their real authors. This build has no API, so no conversation is shown rather than an invented one."
          endpoint="support/chat/threads"
        />
      </div>
    )
  }

  if (threads.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6"><Loading label={t('Reading conversations…')} /></Card>
      </div>
    )
  }
  if (threads.error || !threads.data) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState title={t('Could not read conversations')} description={threads.error?.message} onRetry={() => void threads.refetch()} />
        </Card>
      </div>
    )
  }

  const { rows, summary } = threads.data
  const showList = !isMobile || !selected

  return (
    <div className={shell}>
      {header}
      <Note icon="Clock" title="Not real-time">
        {t('This deployment has no live push channel, so conversations refresh every 15 seconds. Customers can read their own conversations but cannot reply here yet — every message is written by staff.')}
      </Note>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-[12.5px] text-muted">
          {t('Open')}: <span dir="ltr" className="font-mono">{summary.open}</span> · {t('Closed')}:{' '}
          <span dir="ltr" className="font-mono">{summary.closed}</span>
        </p>
        {canPost ? (
          <Button size="sm" onClick={() => setComposing((value) => !value)}>
            <Icon name="Plus" size={14} /> {t('New Conversation')}
          </Button>
        ) : null}
      </div>
      {composing && canPost ? (
        <NewThread
          onCreated={(id) => {
            setComposing(false)
            setSelected(id)
          }}
        />
      ) : null}

      <div className={isMobile ? 'grid gap-4' : 'grid grid-cols-[minmax(240px,320px)_1fr] gap-4'}>
        {showList ? (
          <Card className="p-2">
            {rows.length === 0 ? (
              <EmptyState icon="MessageSquare" title={t('No conversations yet')} description={t('Start one with a customer to see it here.')} />
            ) : (
              <ul className="grid gap-1">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(row.id)}
                      className={cn(
                        'w-full rounded-lg px-3 py-2 text-start text-[13px] hover:bg-tint-blue',
                        selected === row.id && 'bg-tint-blue',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-semibold text-heading">{row.customerName ?? '—'}</span>
                        <StatusPill status={row.status} />
                      </span>
                      <span className="block truncate text-muted">{row.subject}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : null}
        {selected ? (
          <ThreadView threadId={selected} canPost={canPost} canEdit={can('callcenter', 'e')} onBack={() => setSelected('')} />
        ) : !isMobile ? (
          <Card className="p-6">
            <EmptyState icon="MessageSquare" title={t('Choose a conversation')} description={t('Its messages appear here.')} />
          </Card>
        ) : null}
      </div>
    </div>
  )
}

function NewThread({ onCreated }: { onCreated: (id: string) => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [customerId, setCustomerId] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      const created = await chatApi!.open({ customerId, subject: subject.trim(), body: body.trim() })
      void client.invalidateQueries({ queryKey: ['support-chat'] })
      onCreated(created.id)
    } catch (cause) {
      toast.show({
        title: t('Could not start the conversation'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="grid gap-3 rounded-2xl p-5 shadow-sm">
      <CustomerPicker value={customerId} onChange={setCustomerId} label="Choose a customer" />
      <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('Subject')} aria-label={t('Subject')} inputSize="sm" maxLength={200} />
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={4000} placeholder={t('First message')} aria-label={t('First message')} />
      <Button size="sm" className="justify-self-start" disabled={busy || !customerId || !subject.trim() || !body.trim()} onClick={() => void submit()}>
        <Icon name="Send" size={14} /> {t('Start Conversation')}
      </Button>
    </Card>
  )
}

function ThreadView({
  threadId,
  canPost,
  canEdit,
  onBack,
}: {
  threadId: string
  canPost: boolean
  canEdit: boolean
  onBack: () => void
}) {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const client = useQueryClient()
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  const thread = useQuery<ChatThreadDetail>({
    queryKey: ['support-chat', 'thread', threadId],
    queryFn: () => chatApi!.thread(threadId),
    enabled: chatApi !== null,
    refetchInterval: POLL_MS,
  })

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await work()
      void client.invalidateQueries({ queryKey: ['support-chat'] })
      return true
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return false
    } finally {
      setBusy(false)
    }
  }

  if (thread.isLoading) {
    return (
      <Card className="p-6"><Loading label={t('Reading the conversation…')} /></Card>
    )
  }
  if (thread.error || !thread.data) {
    return (
      <Card className="p-6">
        <ErrorState title={t('Could not read the conversation')} description={thread.error?.message} onRetry={() => void thread.refetch()} />
      </Card>
    )
  }

  const view = thread.data
  return (
    <Card className="grid gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {isMobile ? (
            <Button variant="ghost" size="sm" onClick={onBack} aria-label={t('Back to conversations')}>
              <Icon name="ArrowLeft" size={14} className="rtl:rotate-180" /> {t('Conversations')}
            </Button>
          ) : null}
          <h2 className="text-base font-semibold text-heading">{view.subject}</h2>
          <p className="text-[12px] text-muted">{view.customerName ?? '—'}</p>
        </div>
        <span className="flex items-center gap-2">
          <StatusPill status={view.status} />
          {canEdit ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void act(() => chatApi!.setStatus(view.id, view.status === 'open' ? 'closed' : 'open'))}
            >
              {view.status === 'open' ? t('Close') : t('Reopen')}
            </Button>
          ) : null}
        </span>
      </div>

      <ol className="grid max-h-[420px] gap-2 overflow-y-auto" aria-label={t('Messages')}>
        {view.messages.map((message) => (
          <li key={message.id} className="rounded-lg border border-border px-3 py-2">
            <p className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
              <span className="font-semibold text-heading">{message.authorName}</span>
              <span>{formatDate(message.createdAt, language, DATE_TIME)}</span>
            </p>
            <p className="mt-1 whitespace-pre-wrap text-[13px] text-body">{message.body}</p>
          </li>
        ))}
      </ol>

      {canPost && view.status === 'open' ? (
        <div className="grid gap-2">
          <Textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={2} maxLength={4000} placeholder={t('Write a reply')} aria-label={t('Write a reply')} />
          <Button
            size="sm"
            className="justify-self-start"
            disabled={busy || !reply.trim()}
            onClick={() => void act(() => chatApi!.reply(view.id, reply.trim())).then((ok) => ok && setReply(''))}
          >
            <Icon name="Send" size={14} /> {t('Send Reply')}
          </Button>
        </div>
      ) : view.status === 'closed' ? (
        <p className="m-0 text-[12.5px] text-muted">{t('This conversation is closed.')}</p>
      ) : (
        <p className="m-0 text-[12.5px] text-muted">{t('Replying needs the call-centre create permission.')}</p>
      )}
    </Card>
  )
}
