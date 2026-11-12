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

/* ── Control Room · tickets group: CRTickets · CRTicket · CRComms · CRWhatsApp ── */
import type {
  CrAnnouncementDraft,
  CrCommsAction,
  CrCommsChannel,
  CrTicketReply,
  CrTicketRuleKey,
  CrWaTemplateDraft,
} from '@/data/repository/rows-control-room'

export const crTicketsKeys = {
  tickets: [...CR_QUERY_ROOT, 'tickets'] as const,
  ticket: (id: string) => [...CR_QUERY_ROOT, 'ticket', id] as const,
  comms: [...CR_QUERY_ROOT, 'comms'] as const,
  whatsapp: [...CR_QUERY_ROOT, 'whatsapp-templates'] as const,
}

const notServedRetry = (count: number, error: unknown) => !isNotServed(error) && count < 2

export function useControlRoomTickets() {
  return useQuery({
    queryKey: crTicketsKeys.tickets,
    queryFn: () => controlRoomApi.tickets(),
    retry: notServedRetry,
    /* The SLA clocks are relative, as on the home page. */
    refetchInterval: 60_000,
  })
}

export function useControlRoomTicket(id: string) {
  return useQuery({
    queryKey: crTicketsKeys.ticket(id),
    queryFn: () => controlRoomApi.ticket(id),
    /* A ticket that is not there will not appear on a retry either. */
    retry: (count, error) => notServedRetry(count, error) && !(error instanceof RepositoryError && error.code === 'not_found'),
    refetchInterval: 60_000,
  })
}

export function useControlRoomComms() {
  return useQuery({ queryKey: crTicketsKeys.comms, queryFn: () => controlRoomApi.comms(), retry: notServedRetry })
}

export function useControlRoomWhatsApp() {
  return useQuery({ queryKey: crTicketsKeys.whatsapp, queryFn: () => controlRoomApi.whatsappTemplates(), retry: notServedRetry })
}

/** The tickets group's writes, refreshed and undone the way
 *  `useControlRoomActions` does it. */
export function useTicketsGroupActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }

  return {
    ticketAct: useMutation({
      mutationFn: async ({ ticketId, actor }: { ticketId: string; actor: CrActor }) =>
        withRefresh(await controlRoomApi.ticketAct(ticketId, actor)),
    }),
    distribute: useMutation({ mutationFn: async () => withRefresh(await controlRoomApi.distributeTickets()) }),
    setRule: useMutation({
      mutationFn: async ({ key, enabled }: { key: CrTicketRuleKey; enabled: boolean }) =>
        withRefresh(await controlRoomApi.setTicketRule(key, enabled)),
    }),
    link: useMutation({
      mutationFn: async ({ ticketId, incidentId }: { ticketId: string; incidentId: string }) =>
        withRefresh(await controlRoomApi.linkTicketToIncident(ticketId, incidentId)),
    }),
    reply: useMutation({
      mutationFn: async ({ ticketId, reply, actor }: { ticketId: string; reply: CrTicketReply; actor: CrActor }) =>
        withRefresh(await controlRoomApi.replyToTicket(ticketId, reply, actor)),
    }),
    commsAct: useMutation({ mutationFn: async (action: CrCommsAction) => withRefresh(await controlRoomApi.commsAct(action)) }),
    announce: useMutation({
      mutationFn: async (draft: CrAnnouncementDraft) => withRefresh(await controlRoomApi.createAnnouncement(draft)),
    }),
    setChannel: useMutation({
      mutationFn: async ({ key, enabled }: { key: CrCommsChannel; enabled: boolean }) =>
        withRefresh(await controlRoomApi.setCommsChannel(key, enabled)),
    }),
    submitTemplate: useMutation({
      mutationFn: async ({ draft, replacesId }: { draft: CrWaTemplateDraft; replacesId?: string }) =>
        withRefresh(await controlRoomApi.submitWhatsAppTemplate(draft, replacesId)),
    }),
  }
}
/* ── end tickets group ── */
