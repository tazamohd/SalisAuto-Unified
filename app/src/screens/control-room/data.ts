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
// Control Room · tenants group
import type { CrTenantStatusInput } from '@/data/repository/apis-control-room-tenants'
import type { CrPartnerDraft, CrTenantControl } from '@/data/repository/rows-control-room'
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

const notServedRetry = (count: number, error: unknown) => !isNotServed(error) && count < 2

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
