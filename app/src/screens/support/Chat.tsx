import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FeatureHeader } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/Toast'
import { can } from '@/data/rbac'
import { crmChannelsApi } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiGap, Stamp, Tag, errorText, useRefresh } from '@/screens/crm/channels-ui'

/** Live Chat (BLK-013 wave 2, pack AG) — the service desk's side of the
 *  customer conversations.
 *
 *  Customers write to the workshop from the customer portal
 *  (`portal_messages`, part I, `drizzle/0032`); until now nothing on the staff
 *  side showed those messages. The thread list is aggregated by the server
 *  (`GET /crm/portal-messages/threads`) — one row per customer, with whether
 *  the customer is waiting on a reply — and a thread is that customer's own
 *  messages (`GET /crm/portal-messages?customerId=`). A reply goes back
 *  through `POST /crm/portal-messages` (`crm:c`) and appears in the
 *  customer's portal and in their app notifications.
 *
 *  It is a message thread, not a real-time socket: the list refreshes when a
 *  reply is sent or on demand, and nothing claims a customer is "online" or
 *  "typing" — no presence is recorded. */
export function Chat() {
  const { t } = usePreferences()
  const { role } = useSession()
  const toast = useToast()
  const refresh = useRefresh('crm-chat')
  const [selected, setSelected] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const threads = useQuery({
    queryKey: ['crm-chat', 'threads'],
    queryFn: () => crmChannelsApi!.chatThreads(),
    enabled: crmChannelsApi !== null,
  })
  const thread = useQuery({
    queryKey: ['crm-chat', 'thread', selected],
    queryFn: () => crmChannelsApi!.chatThread(selected!),
    enabled: crmChannelsApi !== null && selected !== null,
  })
  const mayReply = can('crm', 'c', role)

  const header = (
    <FeatureHeader
      icon="MessageSquare"
      title="Live Chat"
      subtitle="Customer conversations from the customer portal"
      actions={
        crmChannelsApi ? (
          <Button variant="outline" onClick={() => void refresh()}>
            <Icon name="RefreshCw" size={15} />
            {t('Refresh')}
          </Button>
        ) : null
      }
    />
  )

  if (crmChannelsApi === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ApiGap
          icon="MessageSquare"
          title="Live Chat"
          endpoint="GET /crm/portal-messages/threads"
          detail="Customer conversations are stored by the server. This build has no API configured, so no conversation is shown and no reply can be sent."
        />
      </div>
    )
  }

  async function send() {
    if (!selected || !body.trim()) return
    setSending(true)
    try {
      await crmChannelsApi!.replyInThread({ customerId: selected, body: body.trim() })
      setBody('')
      await refresh()
    } catch (cause) {
      toast.show({ title: t('Your reply was not sent'), description: errorText(cause), error: true })
    } finally {
      setSending(false)
    }
  }

  const rows = threads.data?.rows ?? []
  const current = rows.find((r) => r.customerId === selected)

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      {threads.data ? (
        <p className="m-0 text-[13px] text-muted" role="status">
          {threads.data.awaitingReply} {t('conversations are waiting on a reply.')}
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
        <Card className="flex flex-col gap-2 p-3">
          <h2 className="m-0 px-1 text-sm font-bold text-heading">{t('Conversations')}</h2>
          {threads.isLoading ? (
            <Loading label={t('Loading conversations...')} />
          ) : threads.isError ? (
            <ErrorState description={errorText(threads.error)} onRetry={() => void threads.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState icon="MessageSquare" title={t('No conversations yet')} description={t('When a customer writes from the portal, the conversation appears here.')} />
          ) : (
            <ul className="m-0 grid list-none gap-1 p-0">
              {rows.map((r) => (
                <li key={r.customerId}>
                  <button
                    type="button"
                    onClick={() => setSelected(r.customerId)}
                    aria-pressed={selected === r.customerId}
                    className={`flex w-full cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2 text-start focus-visible:ring-2 focus-visible:ring-salis-blue ${selected === r.customerId ? 'border-salis-blue bg-tint-blue' : 'border-border bg-card'}`}
                  >
                    <span className="flex w-full items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-heading">{r.customerName ?? t('Customer')}</span>
                      {r.awaitingReply ? <Tag tone="orange">{t('Awaiting reply')}</Tag> : null}
                    </span>
                    <span className="truncate text-[12px] text-muted">{r.lastBody}</span>
                    <Stamp value={r.lastAt} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-4">
          {selected === null ? (
            <EmptyState icon="MessagesSquare" title={t('Choose a conversation')} description={t('Pick a customer on the left to read the thread and reply.')} />
          ) : thread.isLoading ? (
            <Loading label={t('Loading the conversation...')} />
          ) : thread.isError || !thread.data ? (
            <ErrorState description={thread.error ? errorText(thread.error) : undefined} onRetry={() => void thread.refetch()} />
          ) : (
            <>
              <h2 className="m-0 text-sm font-bold text-heading">{current?.customerName ?? t('Customer')}</h2>
              {thread.data.truncated ? <p className="m-0 text-[12.5px] text-muted">{t('Only the most recent messages are shown.')}</p> : null}
              <ul className="m-0 grid list-none gap-2 p-0" aria-live="polite">
                {[...thread.data.messages].reverse().map((m) => (
                  <li
                    key={m.id}
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-[13px] ${m.authorKind === 'staff' ? 'ms-auto bg-tint-blue text-heading' : 'me-auto bg-inset text-heading'}`}
                  >
                    <p className="m-0 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted">
                      <span>{m.authorKind === 'staff' ? t('Service desk') : t('Customer')} · {m.authorName}</span>
                      {m.jobCode ? <span dir="ltr" className="font-mono">{m.jobCode}</span> : null}
                    </p>
                    <p className="m-0 whitespace-pre-wrap">{m.body}</p>
                    <p className="m-0 text-end"><Stamp value={m.createdAt} /></p>
                  </li>
                ))}
              </ul>
              {mayReply ? (
                <form
                  className="grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void send()
                  }}
                >
                  <Textarea id="chat-reply" rows={3} maxLength={2000} value={body} onChange={(event) => setBody(event.target.value)} aria-label={t('Your reply')} placeholder={t('Your reply')} />
                  <div className="flex justify-end">
                    <Button type="submit" disabled={!body.trim() || sending}>
                      <Icon name="Send" size={15} />
                      {sending ? t('Sending...') : t('Send reply')}
                    </Button>
                  </div>
                </form>
              ) : null}
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
