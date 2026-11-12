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
import type { CrReviewDecisionDraft } from '@/data/repository/rows-control-room' // Control Room · requests group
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

// ── Control Room · requests group ──
/** Keys for «الطلبات» and «مراجعة طلب اشتراك», under `CR_QUERY_ROOT` so every
 *  write's refresh reaches them. */
export const crRequestKeys = {
  board: [...CR_QUERY_ROOT, 'requests'] as const,
  review: (id: string) => [...CR_QUERY_ROOT, 'requests', 'review', id] as const,
}

export function useControlRoomRequests() {
  return useQuery({
    queryKey: crRequestKeys.board,
    queryFn: () => controlRoomApi.requests(),
    retry: (count, error) => !isNotServed(error) && count < 2,
    /* The SLA clocks are relative, as on the home page. */
    refetchInterval: 60_000,
  })
}

export function useControlRoomSignupReview(id: string) {
  return useQuery({
    queryKey: crRequestKeys.review(id),
    queryFn: () => controlRoomApi.signupReview(id),
    /* Neither "not served" nor "no such request" changes on a retry. */
    retry: (count, error) => !isNotServed(error) && !(error instanceof RepositoryError && error.code === 'not_found') && count < 2,
    enabled: id.length > 0,
  })
}

export function useControlRoomRequestActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }

  const act = useMutation({
    mutationFn: async ({ requestId, actor }: { requestId: string; actor: CrActor }) =>
      withRefresh(await controlRoomApi.actOnRequest(requestId, actor)),
  })
  const decideSignup = useMutation({
    mutationFn: async ({ requestId, draft, actor }: { requestId: string; draft: CrReviewDecisionDraft; actor: CrActor }) =>
      withRefresh(await controlRoomApi.decideSignup(requestId, draft, actor)),
  })
  const bookSession = useMutation({
    mutationFn: async (requestId: string) => withRefresh(await controlRoomApi.bookReviewSession(requestId)),
  })
  return { act, decideSignup, bookSession }
}
