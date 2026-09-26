import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiPlatform, RepositoryError } from '@/data/repository'
import type { AiConversationChannel } from '@/data/ai-types'

/** The AI platform's server reads, through TanStack Query (BLK-013 wave 2,
 *  pack AI).
 *
 *  There is deliberately no fixture fallback anywhere here. `aiPlatform` is
 *  null on a build with no API, so every hook stays disabled there and the
 *  screen says the API is needed — there is no AI provider integrated in this
 *  system, and a reply, a score or a setting invented on the client would be
 *  the fabrication these screens exist to refuse. Each hook is registered in
 *  `app/scripts/build-registry.mjs`'s REPORT_HOOK lists with the endpoint it
 *  reads. */

/** `GET /ai/status` — whether any model sits behind the seam. */
export function useAiStatus() {
  return useQuery({
    queryKey: ['ai', 'status'],
    queryFn: () => aiPlatform!.status(),
    enabled: aiPlatform !== null,
  })
}

/** `GET /ai/model-settings` (aiadmin). */
export function useAiModelSettings() {
  return useQuery({
    queryKey: ['ai', 'model-settings'],
    queryFn: () => aiPlatform!.modelSettings(),
    enabled: aiPlatform !== null,
  })
}

/** `GET /ai/automation/summary` (ai:v, D-182). */
export function useAutomationSummary() {
  return useQuery({
    queryKey: ['ai', 'automation-summary'],
    queryFn: () => aiPlatform!.automationSummary(),
    enabled: aiPlatform !== null,
  })
}

/** `GET /ai/fraud/review` — rule-based, not machine learning. */
export function useFraudReview() {
  return useQuery({
    queryKey: ['ai', 'fraud-review'],
    queryFn: () => aiPlatform!.fraudReview(),
    enabled: aiPlatform !== null,
  })
}

/** `GET /ai/service-advisor/vehicles/:id` — recorded history only. */
export function useServiceAdvisorContext(vehicleId: string | undefined) {
  return useQuery({
    queryKey: ['ai', 'service-advisor', vehicleId],
    queryFn: () => aiPlatform!.serviceAdvisor(vehicleId!),
    enabled: aiPlatform !== null && Boolean(vehicleId),
  })
}

/** `GET /ai/damage/jobs/:id` — the job's recorded findings and media counts. */
export function useDamageContext(jobId: string | undefined) {
  return useQuery({
    queryKey: ['ai', 'damage', jobId],
    queryFn: () => aiPlatform!.damage(jobId!),
    enabled: aiPlatform !== null && Boolean(jobId),
  })
}

/** `GET /ai/conversations/:id/messages` — a recorded transcript. */
export function useAiTranscript(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['ai', 'transcript', conversationId],
    queryFn: () => aiPlatform!.transcript(conversationId!),
    enabled: aiPlatform !== null && Boolean(conversationId),
  })
}

/** `POST /ai/chat`. A 503 is the expected answer while no provider is
 *  configured — the caller shows it as the honest "not configured" state, and
 *  the server has recorded nothing. */
export function useAiChat(channel: AiConversationChannel) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { content: string; conversationId?: string; promptId?: string }) => {
      if (!aiPlatform) throw new RepositoryError('unsupported', 'This build has no API.')
      return aiPlatform.send({ channel, ...input })
    },
    onSuccess: async (result) => {
      await client.invalidateQueries({ queryKey: ['conversations'] })
      await client.invalidateQueries({ queryKey: ['ai', 'transcript', result.conversation._id] })
    },
  })
}

/** True when a failure is the seam refusing for want of a provider (or of
 *  secret storage), rather than a fault. */
export function isNotConfigured(error: unknown): boolean {
  return error instanceof RepositoryError && (error.status === 503 || error.code === 'external_dependency_unavailable')
}
