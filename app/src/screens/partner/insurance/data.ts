/** The insurer portal's react-query hooks over `insurerPortalApi`.
 *
 *  Every key sits under `INS_QUERY_ROOT`, so one write refreshes everything it
 *  could have changed — an approved estimate moves the home counts and the
 *  claims list together. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { insurerPortalApi, type InsBoard } from '@/data/repository/apis-insurer-portal'
import type {
  InsAutoRuleKey,
  InsDecisionDraft,
  InsLineChoice,
  InsPhotoKey,
  InsStaffInviteDraft,
  InsWorkshopInviteDraft,
} from '@/data/repository/rows-insurer-portal'
import { RepositoryError } from '@/data/repository'

export const INS_QUERY_ROOT = ['insurer-portal'] as const

export const insKeys = {
  home: [...INS_QUERY_ROOT, 'home'] as const,
  claims: [...INS_QUERY_ROOT, 'claims'] as const,
  detail: [...INS_QUERY_ROOT, 'claim'] as const,
  network: [...INS_QUERY_ROOT, 'network'] as const,
  payments: [...INS_QUERY_ROOT, 'payments'] as const,
  settings: [...INS_QUERY_ROOT, 'settings'] as const,
  survey: [...INS_QUERY_ROOT, 'survey'] as const,
}

/** The server does not serve this read: a state to say so, not an error to
 *  retry. */
export function isNotServed(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'unsupported'
}

const retry = (count: number, error: Error) => !isNotServed(error) && count < 2

export const useInsHome = () => useQuery({ queryKey: insKeys.home, queryFn: () => insurerPortalApi.home(), retry })
export const useInsClaims = () => useQuery({ queryKey: insKeys.claims, queryFn: () => insurerPortalApi.claims(), retry })
export const useInsClaimDetail = () =>
  useQuery({ queryKey: insKeys.detail, queryFn: () => insurerPortalApi.claimDetail(), retry })
export const useInsNetwork = () => useQuery({ queryKey: insKeys.network, queryFn: () => insurerPortalApi.network(), retry })
export const useInsPayments = () => useQuery({ queryKey: insKeys.payments, queryFn: () => insurerPortalApi.payments(), retry })
export const useInsSettings = () => useQuery({ queryKey: insKeys.settings, queryFn: () => insurerPortalApi.settings(), retry })
export const useInsSurvey = () => useQuery({ queryKey: insKeys.survey, queryFn: () => insurerPortalApi.survey(), retry })

/** Every write of the seven boards, each refreshing the portal and handing its
 *  `undo` back for the toast. */
export function useInsActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: INS_QUERY_ROOT })
  const withRefresh = async <T extends { undo: () => Promise<void> }>(result: T): Promise<T> => {
    await refresh()
    return {
      ...result,
      undo: async () => {
        await result.undo()
        await refresh()
      },
    }
  }

  return {
    actOnRow: useMutation({
      mutationFn: async ({ board, rowId }: { board: InsBoard; rowId: string }) =>
        withRefresh(await insurerPortalApi.actOnRow(board, rowId)),
    }),
    approveSuggested: useMutation({ mutationFn: async () => withRefresh(await insurerPortalApi.approveSuggested()) }),
    createPayout: useMutation({ mutationFn: async () => withRefresh(await insurerPortalApi.createPayout()) }),
    setAutoRule: useMutation({
      mutationFn: async ({ key, on }: { key: InsAutoRuleKey; on: boolean }) =>
        withRefresh(await insurerPortalApi.setAutoRule(key, on)),
    }),
    sendDecision: useMutation({
      mutationFn: async (draft: InsDecisionDraft) => withRefresh(await insurerPortalApi.sendDecision(draft)),
    }),
    inviteWorkshop: useMutation({
      mutationFn: async (draft: InsWorkshopInviteDraft) => withRefresh(await insurerPortalApi.inviteWorkshop(draft)),
    }),
    inviteStaff: useMutation({
      mutationFn: async (draft: InsStaffInviteDraft) => withRefresh(await insurerPortalApi.inviteStaff(draft)),
    }),
    takeShot: useMutation({
      mutationFn: async (key: InsPhotoKey) => {
        await insurerPortalApi.takeShot(key)
        await refresh()
      },
    }),
    setLineChoice: useMutation({
      mutationFn: async ({ itemId, choice }: { itemId: string; choice: InsLineChoice }) => {
        await insurerPortalApi.setLineChoice(itemId, choice)
        await refresh()
      },
    }),
    sendReport: useMutation({ mutationFn: async () => withRefresh(await insurerPortalApi.sendReport()) }),
  }
}
