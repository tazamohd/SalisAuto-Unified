/** The supplier portal's react-query hooks over `supplierPartnerApi`.
 *
 *  Every key sits under `SUP_QUERY_ROOT`, so one write refreshes the home
 *  board, the queue it came from and the figures beside it. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supplierPartnerApi } from '@/data/repository/apis-supplier-partner'
import type { SupAutoReplyKey, SupQuoteDraft, SupUndoable } from '@/data/repository/rows-supplier-partner'
import { RepositoryError } from '@/data/repository/types'

export const SUP_QUERY_ROOT = ['supplier-partner'] as const

/** The live server does not serve this read yet — a state to say so, not an
 *  error to retry. */
export function isNotServed(error: unknown): boolean {
  return error instanceof RepositoryError && error.code === 'unsupported'
}

const retry = (count: number, error: unknown) => !isNotServed(error) && count < 2

export const useSupHome = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'home'], queryFn: () => supplierPartnerApi.home(), retry })
export const useSupRequests = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'requests'], queryFn: () => supplierPartnerApi.requests(), retry })
export const useSupOrders = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'orders'], queryFn: () => supplierPartnerApi.orders(), retry })
export const useSupCatalog = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'catalog'], queryFn: () => supplierPartnerApi.catalog(), retry })
export const useSupFinance = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'finance'], queryFn: () => supplierPartnerApi.finance(), retry })
export const useSupDelivery = () => useQuery({ queryKey: [...SUP_QUERY_ROOT, 'delivery'], queryFn: () => supplierPartnerApi.delivery(), retry })

/** Every write, each refreshing the area and handing back an `undo` that
 *  refreshes it again, for the toast. */
export function useSupActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: SUP_QUERY_ROOT })
  const withRefresh = async (result: SupUndoable): Promise<SupUndoable> => {
    await refresh()
    return {
      undo: async () => {
        await result.undo()
        await refresh()
      },
    }
  }
  return {
    act: useMutation({ mutationFn: async (rowId: string) => withRefresh(await supplierPartnerApi.act(rowId)) }),
    sendQuote: useMutation({ mutationFn: async (draft: SupQuoteDraft) => withRefresh(await supplierPartnerApi.sendQuote(draft)) }),
    orderFromDistributor: useMutation({ mutationFn: async () => withRefresh(await supplierPartnerApi.orderFromDistributor()) }),
    setAutoReply: useMutation({
      mutationFn: async ({ key, on }: { key: SupAutoReplyKey; on: boolean }) => withRefresh(await supplierPartnerApi.setAutoReply(key, on)),
    }),
    deliverStop: useMutation({
      mutationFn: async ({ stopId, proof }: { stopId: string; proof: { photo: boolean; receiver: string; code: string } }) =>
        withRefresh(await supplierPartnerApi.deliverStop(stopId, proof)),
    }),
    readPriceFile: useMutation({ mutationFn: async () => supplierPartnerApi.readPriceFile() }),
  }
}
