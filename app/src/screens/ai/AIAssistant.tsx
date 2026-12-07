import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import {
  aiApi,
  type AssistantThread,
  type AssistantThreadDetail,
  type PendingAction,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useIsMobile } from '@/lib/useMediaQuery'
import { AiApiGap, AiLabel, aiErrorMessage } from './AiShared'

/** The one assistant surface (batch 8, AI1). `/ai-chatbot`,
 *  `/ai-chatbot-assistant` and `/ai-service-advisor` redirect here; their
 *  screens were retired rather than kept as three more doors to one feature.
 *
 *  What the user can rely on, and the screen says so:
 *
 *  - the assistant reads the workshop *as them* — its tools call the same API
 *    with their session, so it cannot see what they cannot;
 *  - it only ever **drafts** a change. Each draft appears below the reply as a
 *    card with Confirm and Reject, and nothing is written until they press
 *    Confirm — then it is their request, with their permissions;
 *  - every reply is labelled AI-generated, with the model and the prompt
 *    template that produced it.
 *
 *  When the deployment has no provider key or the organization has AI turned
 *  off, the server refuses and the screen says which, rather than answering. */

/** The chat pane is the one screen that sizes itself to the viewport rather
 *  than to its content, so the composer stays pinned while the transcript
 *  scrolls. `--vh-full` is `100dvh` where supported, which is what keeps the
 *  composer above Safari's collapsing toolbar instead of behind it; the mobile
 *  height also gives back the status-bar and home-indicator insets the shell
 *  now pads itself by. */
const CHAT_HEIGHT_DESKTOP = 'calc(var(--vh-full) - var(--h-topbar))'
const CHAT_HEIGHT_MOBILE =
  'calc(var(--vh-full) - var(--h-topbar) - var(--safe-top) - var(--safe-bottom))'

interface Suggestion {
  icon: string
  title: string
  desc: string
  iconBg: string
  iconFg: string
}

function useSuggestions(t: (s: string) => string): Suggestion[] {
  return [
    { icon: 'Package', title: t('Low Stock Check'), desc: t('Which parts need reordering?'), iconBg: 'var(--tint-orange)', iconFg: 'var(--salis-orange-ink)' },
    { icon: 'CircleAlert', title: t('Overdue Invoices'), desc: t('List all overdue invoices this month'), iconBg: 'var(--tint-orange)', iconFg: 'var(--salis-orange-ink)' },
    { icon: 'Users', title: t('Technician Load'), desc: t('Show technician workload distribution'), iconBg: 'var(--tint-bright)', iconFg: 'var(--salis-bright-ink)' },
    { icon: 'Calendar', title: t('Today’s Appointments'), desc: t('What appointments do we have today?'), iconBg: 'var(--tint-blue)', iconFg: 'var(--salis-blue)' },
    { icon: 'FileText', title: t('Draft an Estimate'), desc: t('Draft an estimate for the latest open job card'), iconBg: 'var(--tint-navy)', iconFg: 'var(--text-heading)' },
    { icon: 'Wrench', title: t('Open Job Cards'), desc: t('Which job cards are still in progress?'), iconBg: 'var(--tint-blue)', iconFg: 'var(--salis-blue)' },
  ]
}

const ACTION_STATUS_LABEL: Record<PendingAction['status'], string> = {
  pending: 'Awaiting your confirmation',
  confirmed: 'Confirmed',
  rejected: 'Rejected',
  failed: 'Failed',
}

function ActionCard({
  action,
  onConfirm,
  onReject,
  busy,
}: {
  action: PendingAction
  onConfirm: () => void
  onReject: () => void
  busy: boolean
}) {
  const { t } = usePreferences()
  const pending = action.status === 'pending'
  return (
    <Card className="flex flex-col gap-2 border-salis-orange/[.3] p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="FilePen" size={15} className="text-salis-orange" />
        <span className="text-[13px] font-semibold text-heading">{t('Drafted change')}</span>
        <Badge
          background={pending ? 'var(--tint-orange)' : 'var(--tint-neutral)'}
          color={pending ? 'var(--salis-orange)' : 'var(--text-muted)'}
        >
          {t(ACTION_STATUS_LABEL[action.status])}
        </Badge>
      </div>
      <p className="text-sm text-body">{action.summary}</p>
      <p dir="ltr" translate="no" className="font-mono text-[11px] text-muted">
        {action.method} {action.path}
        {action.resultStatus ? ` → ${action.resultStatus}` : ''}
      </p>
      {pending ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onConfirm} disabled={busy}>
            <Icon name="Check" size={14} />
            {t('Confirm and save')}
          </Button>
          <Button size="sm" variant="outline" onClick={onReject} disabled={busy}>
            <Icon name="CircleX" size={14} />
            {t('Reject')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

export function AIAssistant() {
  const { t, language, rtl } = usePreferences()
  const isMobile = useIsMobile()
  const toast = useToast()
  const queryClient = useQueryClient()
  const suggestions = useSuggestions(t)
  const [input, setInput] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  const threads = useQuery({
    queryKey: ['ai', 'threads'],
    queryFn: () => aiApi!.threads(),
    enabled: aiApi !== null,
  })
  const settings = useQuery({
    queryKey: ['ai', 'settings'],
    queryFn: () => aiApi!.settings(),
    enabled: aiApi !== null,
  })
  const activeId = selected ?? threads.data?.data[0]?.id ?? null
  const detail = useQuery({
    queryKey: ['ai', 'thread', activeId],
    queryFn: () => aiApi!.thread(activeId as string),
    enabled: aiApi !== null && activeId !== null,
  })

  const store = (thread: AssistantThreadDetail) => {
    queryClient.setQueryData(['ai', 'thread', thread.id], thread)
    void queryClient.invalidateQueries({ queryKey: ['ai', 'threads'] })
  }

  const send = useMutation({
    mutationFn: async (content: string) => {
      let id = activeId
      if (!id) {
        const created: AssistantThread = await aiApi!.createThread({
          title: content.slice(0, 80),
          locale: language === 'ar' ? 'ar' : 'en',
        })
        id = created.id
        setSelected(id)
      }
      return aiApi!.send(id, content)
    },
    onSuccess: (thread) => {
      store(thread)
      setInput('')
    },
  })

  const newThread = useMutation({
    mutationFn: () => aiApi!.createThread({ locale: language === 'ar' ? 'ar' : 'en' }),
    onSuccess: (thread) => {
      setSelected(thread.id)
      void queryClient.invalidateQueries({ queryKey: ['ai', 'threads'] })
    },
  })

  const decide = useMutation({
    mutationFn: async ({ id, confirm }: { id: string; confirm: boolean }) =>
      confirm ? (await aiApi!.confirm(id)).action : aiApi!.reject(id),
    onSuccess: (action) => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'thread', action.threadId] })
      toast.show({
        title:
          action.status === 'confirmed'
            ? t('Saved. The change was made under your name.')
            : action.status === 'rejected'
              ? t('Draft rejected. Nothing was saved.')
              : t('The change could not be saved.'),
      })
    },
    onError: (error) => toast.show({ title: aiErrorMessage(error, t, rtl) }),
  })

  if (!aiApi) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {isMobile ? <MobilePageHeader icon="Sparkles" title="SALIS AI" subtitle={t('AI Assistant')} /> : null}
        <AiApiGap icon="Sparkles" />
      </div>
    )
  }

  const submit = (text: string) => {
    if (!text.trim() || send.isPending) return
    send.mutate(text.trim())
  }

  const status = settings.data
  const banner =
    status && !status.providerConfigured ? (
      <Alert variant="warning">{t('The AI provider is not configured on this deployment, so no AI answer is available.')}</Alert>
    ) : status && !status.enabled ? (
      <Alert variant="info">
        {t('AI features are turned off for your organization. An administrator can turn them on in Model Settings.')}
      </Alert>
    ) : null

  const thread = detail.data
  const greeting = (
    <div className="flex flex-col items-center justify-center gap-4 py-8">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-salis-blue opacity-25 blur-[20px]" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-salis-gradient text-white shadow-[0_20px_30px_rgba(10,94,215,.3)]">
          <Icon name="Sparkles" size={32} />
        </div>
      </div>
      <h2 className="font-display text-2xl font-black text-heading">{t('How can I help you today?')}</h2>
      <p className="max-w-[440px] text-center text-sm text-muted">
        {t('I read your workshop with your own permissions and can draft changes for you. Nothing is saved until you confirm it.')}
      </p>
    </div>
  )

  const suggestionGrid = (
    <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'mx-auto grid w-full max-w-[720px] grid-cols-3 gap-3'}>
      {suggestions.map((s) => (
        <button
          key={s.title}
          type="button"
          onClick={() => submit(s.desc)}
          disabled={send.isPending}
          className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5 text-start transition-all hover:border-salis-blue/[.3] hover:shadow-lg focus-visible:ring-2 focus-visible:ring-salis-blue focus-visible:ring-offset-2 disabled:opacity-50"
        >
          <span className="flex rounded-lg p-1.5" style={{ background: s.iconBg, color: s.iconFg }}>
            <Icon name={s.icon} size={14} />
          </span>
          <span className="text-[13px] font-medium text-heading">{s.title}</span>
          <span className="text-[11px] text-muted">{s.desc}</span>
        </button>
      ))}
    </div>
  )

  /* The selected thread's messages are on their way: say so, rather than
   * showing the greeting as if the conversation were empty. */
  const transcript = detail.isLoading ? (
    <Loading label="Loading conversation..." />
  ) : detail.isError ? (
    <ErrorState description={aiErrorMessage(detail.error, t, rtl)} onRetry={() => void detail.refetch()} />
  ) : thread && thread.messages.length > 0 ? (
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
        {thread.messages.map((message) => (
          <div key={message.id} className={message.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={
                message.role === 'user'
                  ? 'max-w-[85%] rounded-2xl bg-salis-gradient px-4 py-2.5 text-sm text-white'
                  : 'flex max-w-[85%] flex-col gap-2 rounded-2xl border border-border bg-card px-4 py-3'
              }
            >
              {message.role === 'assistant' ? <AiLabel model={message.model} templateId={message.templateId} /> : null}
              <p className={message.role === 'user' ? 'whitespace-pre-wrap' : 'whitespace-pre-wrap text-sm text-body'}>
                {message.content}
              </p>
            </div>
          </div>
        ))}
        {thread.actions.map((action) => (
          <ActionCard
            key={action.id}
            action={action}
            busy={decide.isPending}
            onConfirm={() => decide.mutate({ id: action.id, confirm: true })}
            onReject={() => decide.mutate({ id: action.id, confirm: false })}
          />
        ))}
        {send.isPending ? (
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <Icon name="Loader" size={14} className="animate-spin motion-reduce:animate-none" />
            {t('Working on it…')}
          </p>
        ) : null}
      </div>
    ) : (
      <div className="flex flex-col gap-5">
        {greeting}
        {suggestionGrid}
      </div>
    )

  const composer = (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(input)
      }}
      className={isMobile ? 'border-t border-border bg-card p-3' : 'border-t border-border bg-card px-6 py-4'}
    >
      <div className="mx-auto flex max-w-[760px] flex-col gap-2">
        {send.isError ? <Alert variant="warning">{aiErrorMessage(send.error, t, rtl)}</Alert> : null}
        <div className="flex gap-2.5">
          <Input
            inputSize="md"
            placeholder={t('Ask SALIS AI anything...')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={4000}
            className="flex-1"
            aria-label={t('Message')}
          />
          <Button type="submit" disabled={!input.trim() || send.isPending} aria-label={t('Send')}>
            <Icon name="ArrowUp" size={18} />
          </Button>
        </div>
        <p className="text-[11px] text-muted">
          {t('Replies are AI-generated and can be wrong. Avoid typing phone numbers or ID numbers into the chat.')}
        </p>
      </div>
    </form>
  )

  const threadItems = threads.data?.data ?? []
  /* The conversation list's own states. A first visit has no threads; the
   * greeting beside it is where one starts. */
  const threadList = threads.isLoading ? (
    <Loading inline label="Loading conversations..." className="px-3 py-2" />
  ) : threads.isError ? (
    <ErrorState description={aiErrorMessage(threads.error, t, rtl)} onRetry={() => void threads.refetch()} />
  ) : threadItems.length === 0 ? (
    <EmptyState
      icon="MessagesSquare"
      title="No conversations yet"
      description="Ask a question to start your first conversation."
    />
  ) : threadItems.map((item) => (
    <button
      key={item.id}
      type="button"
      onClick={() => setSelected(item.id)}
      className={
        'w-full truncate rounded-lg px-3 py-2 text-start text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-salis-blue ' +
        (item.id === activeId ? 'bg-tint-blue font-semibold text-salis-blue' : 'text-body hover:bg-inset')
      }
    >
      {item.title}
    </button>
  ))

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col motion-reduce:animate-none" style={{ height: CHAT_HEIGHT_MOBILE }}>
        <MobilePageHeader icon="Sparkles" title="SALIS AI" subtitle={t('AI Assistant')} />
        <div className="flex items-center gap-2 px-4 pt-2">
          {threads.isLoading ? (
            <Loading inline label="Loading conversations..." className="flex-1" />
          ) : (
            <Select
              value={activeId ?? ''}
              onChange={(e) => setSelected(e.target.value || null)}
              aria-label={t('Conversation')}
              className="flex-1"
            >
              {(threads.data?.data ?? []).length === 0 ? <option value="">{t('New conversation')}</option> : null}
              {(threads.data?.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </Select>
          )}
          <Button variant="outline" size="sm" onClick={() => newThread.mutate()} aria-label={t('New conversation')}>
            <Icon name="Plus" size={16} />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-4">
            {banner}
            {transcript}
          </div>
        </div>
        {composer}
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up motion-reduce:animate-none" style={{ height: CHAT_HEIGHT_DESKTOP }}>
      <aside className="flex w-[240px] flex-shrink-0 flex-col gap-2 border-e border-border bg-card p-3">
        <Button variant="outline" size="sm" onClick={() => newThread.mutate()} disabled={newThread.isPending}>
          <Icon name="Plus" size={14} />
          {t('New conversation')}
        </Button>
        <div className="flex flex-col gap-1 overflow-y-auto">{threadList}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border bg-card px-6 py-3">
          <span className="flex rounded-lg bg-salis-gradient p-1.5 text-white">
            <Icon name="Sparkles" size={16} />
          </span>
          <span className="text-sm font-semibold text-heading">SALIS AI</span>
          <span className="text-[12px] text-muted">{t('Drafts only — you confirm every change')}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col gap-4">
            {banner}
            {transcript}
          </div>
        </div>
        {composer}
      </div>
    </div>
  )
}
