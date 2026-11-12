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
// Control Room · staff group
import type {
  CrHelpArticleDraft,
  CrHelpSettingKey,
  CrSecurityPolicyKey,
  CrTeamInviteDraft,
  CrTeamPolicyKey,
} from '@/data/repository/rows-control-room'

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

/* ── Control Room · staff group ── team · security · help ── */

export const crStaffGroupKeys = {
  team: [...CR_QUERY_ROOT, 'team'] as const,
  security: [...CR_QUERY_ROOT, 'security'] as const,
  help: [...CR_QUERY_ROOT, 'help'] as const,
}

const notServedRetry = (count: number, error: unknown) => !isNotServed(error) && count < 2

export function useControlRoomTeam() {
  return useQuery({ queryKey: crStaffGroupKeys.team, queryFn: () => controlRoomApi.team(), retry: notServedRetry })
}

export function useControlRoomSecurity() {
  return useQuery({ queryKey: crStaffGroupKeys.security, queryFn: () => controlRoomApi.security(), retry: notServedRetry })
}

export function useControlRoomHelp() {
  return useQuery({ queryKey: crStaffGroupKeys.help, queryFn: () => controlRoomApi.help(), retry: notServedRetry })
}

/** The team, security and help-centre writes. Each refreshes the area and
 *  hands back an `undo` that refreshes it again, as `useControlRoomActions`. */
export function useStaffGroupActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }
  const api = controlRoomApi
  return {
    invite: useMutation({ mutationFn: async (draft: CrTeamInviteDraft) => withRefresh(await api.inviteTeamMember(draft)) }),
    approveSwap: useMutation({ mutationFn: async (id: string) => withRefresh(await api.approveShiftSwap(id)) }),
    setTeamPolicy: useMutation({
      mutationFn: async ({ key, on }: { key: CrTeamPolicyKey; on: boolean }) => withRefresh(await api.setTeamPolicy(key, on)),
    }),
    resolveAlert: useMutation({ mutationFn: async (id: string) => withRefresh(await api.resolveSecurityAlert(id)) }),
    sendMfa: useMutation({ mutationFn: async () => withRefresh(await api.sendMfaActivation()) }),
    setSecurityPolicy: useMutation({
      mutationFn: async ({ key, on }: { key: CrSecurityPolicyKey; on: boolean }) => withRefresh(await api.setSecurityPolicy(key, on)),
    }),
    createArticle: useMutation({ mutationFn: async (draft: CrHelpArticleDraft) => withRefresh(await api.createHelpArticle(draft)) }),
    publishArticle: useMutation({ mutationFn: async (id: string) => withRefresh(await api.publishHelpArticle(id)) }),
    assignUpdate: useMutation({ mutationFn: async (id: string) => withRefresh(await api.assignHelpUpdate(id)) }),
    draftFromGap: useMutation({ mutationFn: async (id: string) => withRefresh(await api.draftFromGap(id)) }),
    draftAllGaps: useMutation({ mutationFn: async () => withRefresh(await api.draftAllGaps()) }),
    setHelpSetting: useMutation({
      mutationFn: async ({ key, on }: { key: CrHelpSettingKey; on: boolean }) => withRefresh(await api.setHelpSetting(key, on)),
    }),
  }
}
/* ── end Control Room · staff group ── */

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

// Control Room · tenants group
import type { CrTenantStatusInput } from '@/data/repository/apis-control-room-tenants'
import type { CrPartnerDraft, CrTenantControl } from '@/data/repository/rows-control-room'
/* ═══════════════════════ Control Room · tenants group ═══════════════════════
 * CRTenants, CRTenant, CRBilling, CRPartners. Keys sit under `CR_QUERY_ROOT`,
 * so every write here also refreshes the home page's queue and counts (a
 * billing approval is a home-queue request too). */

export const crTenantsKeys = {
  directory: (q = '') => [...CR_QUERY_ROOT, 'tenant-directory', q] as const,
  tenant: (id: string) => [...CR_QUERY_ROOT, 'tenant', id] as const,
  billing: [...CR_QUERY_ROOT, 'billing'] as const,
  partners: [...CR_QUERY_ROOT, 'partners'] as const,
}


export function useCrTenantDirectory(q = '') {
  return useQuery({ queryKey: crTenantsKeys.directory(q), queryFn: () => controlRoomApi.tenantDirectory({ q }), retry: notServedRetry })
}

export function useCrTenant(id: string) {
  return useQuery({
    queryKey: crTenantsKeys.tenant(id),
    queryFn: () => controlRoomApi.tenantDetail(id),
    /* A tenant that does not exist will not appear on a retry either. */
    retry: (count, error) => notServedRetry(count, error) && !(error instanceof RepositoryError && error.code === 'not_found'),
    enabled: id.length > 0,
  })
}

export function useCrBilling() {
  return useQuery({ queryKey: crTenantsKeys.billing, queryFn: () => controlRoomApi.billing(), retry: notServedRetry })
}

export function useCrPartners() {
  return useQuery({ queryKey: crTenantsKeys.partners, queryFn: () => controlRoomApi.partners(), retry: notServedRetry })
}

/** Every write of the four screens, each refreshing the area and handing its
 *  `undo` back for the toast. */
export function useCrTenantsActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: CR_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return { ...result, undo: async () => { await result.undo(); await refresh() } }
  }

  return {
    assignSuccess: useMutation({
      mutationFn: async (tenantIds: readonly string[]) => withRefresh(await controlRoomApi.assignTenantSuccess(tenantIds)),
    }),
    logCall: useMutation({
      mutationFn: async (tenantId: string) => withRefresh(await controlRoomApi.logTenantCall(tenantId)),
    }),
    setStatus: useMutation({
      mutationFn: async ({ tenantId, input, actor }: { tenantId: string; input: CrTenantStatusInput; actor: CrActor }) =>
        withRefresh(await controlRoomApi.setTenantStatus(tenantId, input, actor)),
    }),
    setControl: useMutation({
      mutationFn: async ({ tenantId, control, on }: { tenantId: string; control: CrTenantControl; on: boolean }) =>
        withRefresh(await controlRoomApi.setTenantControl(tenantId, control, on)),
    }),
    requestSupportAccess: useMutation({
      mutationFn: async ({ tenantId, actor }: { tenantId: string; actor: CrActor }) =>
        withRefresh(await controlRoomApi.requestSupportAccess(tenantId, actor)),
    }),
    decideItem: useMutation({
      mutationFn: async ({ tenantId, itemId }: { tenantId: string; itemId: string }) =>
        withRefresh(await controlRoomApi.decideTenantItem(tenantId, itemId)),
    }),
    billingAction: useMutation({
      mutationFn: async (itemId: string) => withRefresh(await controlRoomApi.billingAction(itemId)),
    }),
    sendReminders: useMutation({
      mutationFn: async () => withRefresh(await controlRoomApi.sendPaymentReminders()),
    }),
    partnerAction: useMutation({
      mutationFn: async (partnerId: string) => withRefresh(await controlRoomApi.partnerAction(partnerId)),
    }),
    createPartner: useMutation({
      mutationFn: async (draft: CrPartnerDraft) => withRefresh(await controlRoomApi.createPartner(draft)),
    }),
  }
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */

// Control Room · health group
import type {
  CrFunnelStep,
  CrIncidentTarget,
  CrIncidentUpdateDraft,
  CrReleaseDraft,
  CrReleaseRuleKey,
  CrReleaseTarget,
} from '@/data/repository/rows-control-room'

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
