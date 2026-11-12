/** The Control Room's react-query hooks over `controlRoomApi`.
 *
 *  Screens read through these rather than calling the API themselves, so one
 *  cache key serves every place a figure appears — the header's incident chip
 *  and the home page read the same `home` entry — and a write invalidates
 *  everything under `CR_QUERY_ROOT` at once.
 *
 *  Screen agents add their own hook here (one block per screen, under a
 *  `── <screen> ──` marker), keyed under `CR_QUERY_ROOT`. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { controlRoomApi, type CrActor } from '@/data/repository/apis-control-room'
import type { CrTicketDraft } from '@/data/repository/rows-control-room'
// Control Room · health group
import type {
  CrFunnelStep,
  CrIncidentTarget,
  CrIncidentUpdateDraft,
  CrReleaseDraft,
  CrReleaseRuleKey,
  CrReleaseTarget,
} from '@/data/repository/rows-control-room'
import { RepositoryError } from '@/data/repository'

export const CR_QUERY_ROOT = ['control-room'] as const

export const crKeys = {
  home: [...CR_QUERY_ROOT, 'home'] as const,
  tenants: (q = '') => [...CR_QUERY_ROOT, 'tenants', q] as const,
}

/** The live server does not serve this read yet — a state to say so, not an
 *  error to retry. */
export function isNotServed(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'unsupported'
}

export function useControlRoomHome() {
  return useQuery({
    queryKey: crKeys.home,
    queryFn: () => controlRoomApi.home(),
    /* "Not served" will not change on a retry; anything else gets the
     * default retries. */
    retry: (count, error) => !isNotServed(error) && count < 2,
    /* The SLA clocks on the page are relative; keep them honest. */
    refetchInterval: 60_000,
  })
}

/** Writes go through one hook so each refreshes everything it could have
 *  changed, and hands its `undo` back for the toast. */
export function useControlRoomActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }

  const decide = useMutation({
    mutationFn: async ({ decisionId, actor }: { decisionId: string; actor: CrActor }) =>
      withRefresh(await controlRoomApi.decide(decisionId, actor)),
  })
  const approveRequests = useMutation({
    mutationFn: async (requestIds: readonly string[]) => withRefresh(await controlRoomApi.approveRequests(requestIds)),
  })
  const createTicket = useMutation({
    mutationFn: async (draft: CrTicketDraft) => withRefresh(await controlRoomApi.createTicket(draft)),
  })
  return { decide, approveRequests, createTicket }
}

/* ═══════════════════════════════════════ Control Room · health group ═══
 * CRHealth, CRIncident, CRAnalytics, CRReleases. */

export const crHealthKeys = {
  health: [...CR_QUERY_ROOT, 'health'] as const,
  incident: (id: string) => [...CR_QUERY_ROOT, 'incident', id] as const,
  analytics: [...CR_QUERY_ROOT, 'analytics'] as const,
  releases: [...CR_QUERY_ROOT, 'releases'] as const,
}

/** Neither "not served" nor "no such record" changes on a retry. */
function retryHealthGroup(count: number, error: unknown): boolean {
  if (isNotServed(error)) return false
  if (error instanceof RepositoryError && error.code === 'not_found') return false
  return count < 2
}

export function useCrHealth() {
  return useQuery({
    queryKey: crHealthKeys.health,
    queryFn: () => controlRoomApi.health(),
    retry: retryHealthGroup,
    refetchInterval: 60_000,
  })
}

export function useCrIncident(id: string) {
  return useQuery({
    queryKey: crHealthKeys.incident(id),
    queryFn: () => controlRoomApi.incident(id),
    retry: retryHealthGroup,
    /* The duration and the next-update clock are relative. */
    refetchInterval: 60_000,
  })
}

export function useCrAnalytics() {
  return useQuery({ queryKey: crHealthKeys.analytics, queryFn: () => controlRoomApi.analytics(), retry: retryHealthGroup })
}

export function useCrReleases() {
  return useQuery({ queryKey: crHealthKeys.releases, queryFn: () => controlRoomApi.releases(), retry: retryHealthGroup })
}

/** The health group's writes: each refreshes everything under
 *  `CR_QUERY_ROOT` (an incident update moves the home queue's figures too)
 *  and hands its `undo` back for the toast. */
export function useHealthGroupActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }

  const actOnHealthCheck = useMutation({
    mutationFn: async ({ checkId, actor }: { checkId: string; actor: CrActor }) =>
      withRefresh(await controlRoomApi.actOnHealthCheck(checkId, actor)),
  })
  const actOnIncident = useMutation({
    mutationFn: async ({ incidentId, target, actor }: { incidentId: string; target: CrIncidentTarget; actor: CrActor }) =>
      withRefresh(await controlRoomApi.actOnIncident(incidentId, target, actor)),
  })
  const sendIncidentUpdate = useMutation({
    mutationFn: async ({ incidentId, draft }: { incidentId: string; draft: CrIncidentUpdateDraft }) =>
      withRefresh(await controlRoomApi.sendIncidentUpdate(incidentId, draft)),
  })
  const nudgeFunnelStep = useMutation({
    mutationFn: async (step: CrFunnelStep) => withRefresh(await controlRoomApi.nudgeFunnelStep(step)),
  })
  const actOnRelease = useMutation({
    mutationFn: async ({ target, actor }: { target: CrReleaseTarget; actor: CrActor }) =>
      withRefresh(await controlRoomApi.actOnRelease(target, actor)),
  })
  const setReleaseRule = useMutation({
    mutationFn: async ({ rule, on }: { rule: CrReleaseRuleKey; on: boolean }) =>
      withRefresh(await controlRoomApi.setReleaseRule(rule, on)),
  })
  const createRelease = useMutation({
    mutationFn: async ({ draft, actor }: { draft: CrReleaseDraft; actor: CrActor }) =>
      withRefresh(await controlRoomApi.createRelease(draft, actor)),
  })
  return { actOnHealthCheck, actOnIncident, sendIncidentUpdate, nudgeFunnelStep, actOnRelease, setReleaseRule, createRelease }
}
/* ═══════════════════════════════════ end Control Room · health group ═══ */
