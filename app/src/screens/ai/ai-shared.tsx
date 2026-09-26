import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { useToast } from '@/components/ui/Toast'
import { aiPlatform } from '@/data/repository'
import type { AiConversationChannel, AiConversationRow, AiPromptRow, AiStatus } from '@/data/ai-types'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { isNotConfigured, useAiChat, useAiTranscript } from './useAi'

/** Shared pieces of the AI screens (BLK-013 wave 2, pack AI). None of them
 *  reads the repository seam: each screen calls its own hooks and hands the
 *  data down, so the registry credits the screen with what it actually reads. */

/** The page frame every AI screen uses: the design's gradient header on a
 *  desktop, the compact header on a phone. */
export function AiPage({
  icon,
  title,
  subtitle,
  actions,
  children,
}: {
  icon: string
  title: string
  subtitle: string
  actions?: ReactNode
  children: ReactNode
}) {
  const isMobile = useIsMobile()
  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon={icon} title={title} subtitle={subtitle} />
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        {children}
      </div>
    )
  }
  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader icon={icon} title={title} subtitle={subtitle} />
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  )
}

/** Why a figure is absent on a build with no API. */
export function NoApiNote({ endpoint }: { endpoint: string }) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3 text-[13px]">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="Info" size={16} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-heading">{t('This needs the API')}</p>
          <p className="mt-0.5 text-muted">
            {t('This build has no API, so nothing here is shown rather than invented. It reads:')}{' '}
            <EndpointRef value={endpoint} className="text-[11px]" />
          </p>
        </div>
      </div>
    </Card>
  )
}

/** A label on anything the test transport wrote, so it is never read as a
 *  model's answer. */
export function MockBadge() {
  const { t } = usePreferences()
  return (
    <Badge background="var(--tint-orange)" color="var(--salis-orange)">
      {t('Mock — no model produced this')}
    </Badge>
  )
}

/** The provider seam's state, said before anyone types. `capability` names
 *  what needs the model on this screen. */
export function ProviderNotice({
  status,
  capability,
}: {
  status: AiStatus | undefined
  capability: string
}) {
  const { t } = usePreferences()
  if (!aiPlatform) return <NoApiNote endpoint="ai/status" />
  if (!status) return <Loading inline label="Checking the AI provider..." />
  const mock = status.provider.transport === 'mock'
  return (
    <div
      role="status"
      data-testid="ai-provider-notice"
      className="flex items-start gap-3 rounded-lg border border-border bg-inset px-4 py-3 text-[13px]"
    >
      <span className="flex flex-shrink-0 rounded-lg bg-tint-orange p-2 text-salis-orange">
        <Icon name={mock ? 'FlaskConical' : 'PlugZap'} size={16} />
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-heading">
          {mock ? t('Mock AI transport (testing only)') : t('No AI provider is configured')}
        </p>
        <p className="mt-0.5 text-muted">
          {t(capability)}{' '}
          {mock
            ? t('Every response is produced by a deterministic mock and labelled as one. No model is called.')
            : t('is unavailable: nothing is sent to a model and nothing is recorded. An administrator must deploy a provider adapter.')}
        </p>
        {!mock ? (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            {t('Requires:')}
            {status.provider.requires.map((r) => (
              <span key={r} dir="ltr" translate="no" className="font-mono text-body">
                {r}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </div>
  )
}

/** What a 503 from the seam says, where the answer would have gone. */
export function NotConfiguredResult({ message, title }: { message: string; title?: string }) {
  const { t } = usePreferences()
  return (
    <div role="alert" data-testid="ai-not-configured" className="rounded-lg border border-salis-orange/[.4] bg-tint-orange px-4 py-3 text-[13px]">
      <p className="font-semibold text-heading">{title ?? t('Not sent: no AI provider is configured')}</p>
      <p className="mt-0.5 text-muted">{message}</p>
    </div>
  )
}

const CHANNEL_INTRO: Record<AiConversationChannel, string> = {
  assistant: 'Ask about your workshop. Replies need an AI provider; your conversations are kept here.',
  chatbot_assistant: 'A staff chatbot for quick answers while you work. Replies need an AI provider.',
  chatbot_preview:
    'Preview what the customer chatbot would answer. No customer-facing chat channel is connected, so nothing a customer typed is ever here — only staff previews.',
}

/** A conversation console: the recorded conversations of one channel, the
 *  selected transcript, the published prompts to run, and the composer. Every
 *  reply goes through the provider seam; with none configured the send is
 *  refused and the console shows that instead of a reply. */
export function ChatConsole({
  channel,
  conversations,
  loading,
  error,
  onRetry,
  prompts,
  status,
  canSend,
}: {
  channel: AiConversationChannel
  conversations: readonly AiConversationRow[]
  loading: boolean
  error: Error | null
  onRetry: () => void
  prompts: readonly AiPromptRow[]
  status: AiStatus | undefined
  canSend: boolean
}) {
  const { t } = usePreferences()
  const toast = useToast()
  const isMobile = useIsMobile()
  const [selected, setSelected] = useState<string | undefined>(undefined)
  const [promptId, setPromptId] = useState<string | undefined>(undefined)
  const [input, setInput] = useState('')
  const [refusal, setRefusal] = useState<string | null>(null)
  const transcript = useAiTranscript(selected)
  const chat = useAiChat(channel)

  const send = async (event: React.FormEvent) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || !canSend) return
    setRefusal(null)
    try {
      const result = await chat.mutateAsync({ content, conversationId: selected, promptId })
      setInput('')
      setSelected(result.conversation._id)
    } catch (cause) {
      if (isNotConfigured(cause)) {
        setRefusal(cause instanceof Error ? cause.message : String(cause))
        return
      }
      toast.show({
        title: t('Could not send the message'),
        description: cause instanceof Error ? cause.message : String(cause),
        error: true,
      })
    }
  }

  const history = (
    <Card className="flex flex-col gap-2 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{t('Conversations')}</p>
        <Button size="sm" variant="ghost" onClick={() => { setSelected(undefined); setRefusal(null) }}>
          <Icon name="Plus" size={14} />
          {t('New')}
        </Button>
      </div>
      {error ? (
        <ErrorState description={error.message} onRetry={onRetry} />
      ) : loading ? (
        <Loading inline />
      ) : conversations.length === 0 ? (
        <p className="py-3 text-center text-[12.5px] text-muted">{t('No conversations recorded yet.')}</p>
      ) : (
        <ul className="flex max-h-[420px] flex-col gap-1 overflow-y-auto">
          {conversations.map((c) => (
            <li key={c._id}>
              <button
                type="button"
                onClick={() => { setSelected(c._id); setRefusal(null) }}
                aria-current={selected === c._id ? 'true' : undefined}
                className={`w-full rounded-lg px-2.5 py-2 text-start text-[13px] transition-colors focus-visible:ring-2 focus-visible:ring-salis-blue ${
                  selected === c._id ? 'bg-tint-blue text-heading' : 'text-body hover:bg-inset'
                }`}
              >
                <span className="line-clamp-1 font-medium">{c.title}</span>
                <span className="text-[11px] text-muted">
                  {c.date || '—'} · {c.msgs} {t('messages')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )

  const messages = transcript.data?.messages ?? []
  const pane = (
    <Card className="flex min-w-0 flex-1 flex-col gap-3 p-4">
      <ProviderNotice status={status} capability="Replying" />
      <p className="text-[12.5px] text-muted">{t(CHANNEL_INTRO[channel])}</p>

      <div className="flex min-h-[200px] flex-col gap-3" aria-live="polite">
        {!selected ? (
          <EmptyState icon="MessagesSquare" title={t('New conversation')} description={t('Type a message below. It is sent only if an AI provider is configured.')} />
        ) : transcript.isLoading ? (
          <Loading />
        ) : transcript.isError ? (
          <ErrorState description={transcript.error?.message} onRetry={() => void transcript.refetch()} />
        ) : transcript.data && !transcript.data.transcriptRecorded ? (
          <EmptyState
            icon="FileQuestion"
            title={t('Transcript not recorded')}
            description={t('This conversation predates transcript recording: its message count is on record, its messages are not.')}
          />
        ) : (
          messages.map((m) => (
            <div
              key={m._id}
              className={`flex max-w-[85%] flex-col gap-1 rounded-xl px-3.5 py-2.5 text-[13.5px] ${
                m.role === 'user' ? 'self-end bg-tint-blue text-heading' : 'self-start border border-border bg-card text-body'
              }`}
            >
              <span className="text-[11px] font-semibold text-muted">{m.role === 'user' ? t('You') : t('Assistant')}</span>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.mock ? <MockBadge /> : null}
            </div>
          ))
        )}
        {refusal ? <NotConfiguredResult message={refusal} /> : null}
      </div>

      {prompts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-muted">{t('Run with a published prompt:')}</span>
          {prompts.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => setPromptId(promptId === p._id ? undefined : p._id)}
              aria-pressed={promptId === p._id}
              className={`rounded-full border px-2.5 py-1 text-[12px] focus-visible:ring-2 focus-visible:ring-salis-blue ${
                promptId === p._id ? 'border-salis-blue bg-tint-blue text-salis-blue' : 'border-border text-body hover:bg-inset'
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>
      ) : null}

      {canSend ? (
        <form onSubmit={(e) => void send(e)} className="flex gap-2">
          <Input
            inputSize="md"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('Type a message...')}
            aria-label={t('Message')}
            className="flex-1"
            maxLength={4000}
          />
          <Button type="submit" disabled={!input.trim() || chat.isPending} aria-label={t('Send')}>
            <Icon name="ArrowUp" size={16} />
            {chat.isPending ? t('Sending...') : t('Send')}
          </Button>
        </form>
      ) : (
        <p className="text-[12.5px] text-muted">{t('Your role can read these conversations but not start one.')}</p>
      )}
    </Card>
  )

  if (isMobile) {
    return (
      <div className="flex flex-col gap-3">
        {pane}
        {history}
      </div>
    )
  }
  return (
    <div className="flex items-start gap-4">
      <div className="w-[260px] flex-shrink-0">{history}</div>
      {pane}
    </div>
  )
}
