import { useCollection } from '@/data/useCollection'
import type { AiConversationRow, AiPromptRow } from '@/data/ai-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AiPage, ChatConsole } from './ai-shared'
import { useAiStatus } from './useAi'

/** AI Assistant (BLK-013 wave 2, pack AI).
 *
 *  Sending used to show a toast saying the assistant was unavailable, because
 *  no AI endpoint existed. There is still no AI provider integrated in this
 *  system, and this screen still does not pretend otherwise — but what is real
 *  is now wired:
 *
 *  - the conversation history (`conversations`, channel `assistant`) and each
 *    recorded transcript (`GET /ai/conversations/:id/messages`);
 *  - the published prompts from the Prompt Library, which a message can run
 *    with;
 *  - sending (`POST /ai/chat`), which goes through the provider seam. With no
 *    provider the server answers 503 and records nothing, and the screen shows
 *    that where the reply would have been. `GET /ai/status` is read first so
 *    the state is on screen before anyone types.
 *
 *  The six hardcoded "suggestions" (revenue, low stock, overdue invoices …)
 *  are gone: they promised answers the product cannot give. */
export function AIAssistant() {
  const { t } = usePreferences()
  const { can } = useSession()
  const status = useAiStatus()
  const conversations = useCollection('conversations', { filter: { channel: 'assistant' }, sort: 'createdAt:desc', pageSize: 50 })
  const prompts = useCollection('aiPrompts', { filter: { status: 'published' }, sort: 'title:asc', pageSize: 50 })

  return (
    <AiPage icon="Sparkles" title="AI Assistant" subtitle={t('Conversational AI helper')}>
      <ChatConsole
        channel="assistant"
        conversations={(conversations.data ?? []) as readonly AiConversationRow[]}
        loading={conversations.isLoading}
        error={conversations.error}
        onRetry={() => void conversations.refetch()}
        prompts={(prompts.data ?? []) as readonly AiPromptRow[]}
        status={status.data}
        canSend={can('ai', 'c')}
      />
    </AiPage>
  )
}
