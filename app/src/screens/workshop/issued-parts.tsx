import { useQuery } from '@tanstack/react-query'
import type { JobPartRequestRow } from '@contract'
import { ErrorState } from '@/components/ui/States'
import { isLive } from '@/data/repository'
import { fetchIssuedParts } from './api'

/** The parts the workshop was issued for one job card.
 *
 *  **The parts a job consumed are its issued part requests, not its invoice
 *  lines.** An invoice line is what was *billed* — it may carry a markup and
 *  it may sit on another job — while a part request that reached `issued` is
 *  what the storekeeper handed over for this card. Every job-card screen reads
 *  its parts from here, so they cannot drift apart.
 *
 *  `retry: false`: a card with no issued parts answers 200 with an empty
 *  list, and a card the caller may not read answers 404 — both are answers,
 *  not failures to retry. */
export function useIssuedParts(jobRef: string | undefined) {
  return useQuery({
    queryKey: ['job-issued-parts', jobRef ?? ''],
    queryFn: () => fetchIssuedParts(jobRef ?? ''),
    enabled: Boolean(jobRef),
    retry: false,
  })
}

/** A read that failed, said as one: never "no parts yet", which would be a
 *  claim about the card nobody established. Null when there is no failure — and
 *  on a build with no API, which has no server to ask and holds no parts. */
export function issuedPartsFailure(read: ReturnType<typeof useIssuedParts>) {
  if (!isLive || !read.isError) return null
  return <ErrorState description={read.error.message} onRetry={() => void read.refetch()} />
}

/** The issued parts as a list: what was asked for, the SKU it was issued
 *  under, and how many.
 *
 *  No price: a part request carries none. What the job was billed is on the
 *  invoice, and the money is on the totals card. */
export function IssuedPartRows({ rows }: { rows: readonly JobPartRequestRow[] }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-2.5 border-b border-border py-2 last:border-b-0">
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-[13px] font-medium text-body">{row.description}</p>
            {row.issuedPartSku || row.partSku ? (
              <p className="m-0 mt-0.5 font-mono text-xs text-muted" dir="ltr">
                {row.issuedPartSku ?? row.partSku}
              </p>
            ) : null}
          </div>
          <span className="flex-shrink-0 font-mono text-xs text-muted" dir="ltr">
            ×{row.qty}
          </span>
        </li>
      ))}
    </ul>
  )
}
