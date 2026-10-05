import { partsNetwork } from '@/data/repository'

/** Accepting a quotation is a server transaction (it rejects the siblings,
 *  orders the request and raises the order), so it is live-only. On the
 *  fixtures the screen says so instead of offering a button that cannot work —
 *  the same line `Procurement.tsx` draws for an approval. */
export const CAN_ACCEPT_LIVE = partsNetwork !== null

export function useNetworkErrors(...queries: readonly { isError: boolean; error?: unknown }[]) {
  const failed = queries.find((q) => q.isError)
  return failed ? ((failed.error as Error | undefined)?.message ?? undefined) : null
}
