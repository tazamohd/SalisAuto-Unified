/** The Fleet Partner portal's react-query hooks over `fleetPartnerApi`.
 *
 *  One root key, so a write on any screen refreshes every other: an approval
 *  signed on «الموافقات» moves the home page's count and the bell. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fleetPartnerApi } from '@/data/repository/apis-fleet-partner'
import type {
  FltInviteDraft,
  FltRequestDraft,
  FltUndoable,
  FltVehicleDraft,
} from '@/data/repository/rows-fleet-partner'
import { RepositoryError } from '@/data/repository'

export const FLT_QUERY_ROOT = ['fleet-partner'] as const

/** The live server does not serve this read yet: a state to say so, not an
 *  error to retry. */
export function isNotServed(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'unsupported'
}

const retry = (count: number, error: unknown) => !isNotServed(error) && count < 2

export const useFltHome = () => useQuery({ queryKey: [...FLT_QUERY_ROOT, 'home'], queryFn: () => fleetPartnerApi.home(), retry })
export const useFltVehicles = () =>
  useQuery({ queryKey: [...FLT_QUERY_ROOT, 'vehicles'], queryFn: () => fleetPartnerApi.vehicles(), retry })
export const useFltRequestOptions = () =>
  useQuery({ queryKey: [...FLT_QUERY_ROOT, 'request'], queryFn: () => fleetPartnerApi.requestOptions(), retry })
export const useFltApprovals = () =>
  useQuery({ queryKey: [...FLT_QUERY_ROOT, 'approvals'], queryFn: () => fleetPartnerApi.approvals(), retry })
export const useFltBilling = () =>
  useQuery({ queryKey: [...FLT_QUERY_ROOT, 'billing'], queryFn: () => fleetPartnerApi.billing(), retry })
export const useFltTeam = () => useQuery({ queryKey: [...FLT_QUERY_ROOT, 'team'], queryFn: () => fleetPartnerApi.team(), retry })

/** Every write, each refreshing the portal and handing its `undo` back for the
 *  toast. */
export function useFltActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: FLT_QUERY_ROOT })
  const withRefresh = async <T extends FltUndoable>(result: T): Promise<T> => {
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
    act: useMutation({ mutationFn: async (id: string) => withRefresh(await fleetPartnerApi.act(id)) }),
    bookDue: useMutation({ mutationFn: async () => withRefresh(await fleetPartnerApi.bookDueMaintenance()) }),
    addVehicle: useMutation({ mutationFn: async (draft: FltVehicleDraft) => withRefresh(await fleetPartnerApi.addVehicle(draft)) }),
    sendRequest: useMutation({ mutationFn: async (draft: FltRequestDraft) => withRefresh(await fleetPartnerApi.sendRequest(draft)) }),
    invite: useMutation({ mutationFn: async (draft: FltInviteDraft) => withRefresh(await fleetPartnerApi.invite(draft)) }),
  }
}
