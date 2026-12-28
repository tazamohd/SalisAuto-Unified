import { useQuery } from '@tanstack/react-query'
import type { JobPartRequestRow } from '@contract'
import { Icon } from '@/components/ui/Icon'
import { ErrorState } from '@/components/ui/States'
import { StatusChip } from '@/components/ui/StatusChip'
import { usePreferences } from '@/providers/PreferencesProvider'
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

/** An issued part, with the server's count of units no estimate covers. */
type IssuedRow = JobPartRequestRow & { notOnEstimateQty?: number }

function NotOnEstimate({ row }: { row: IssuedRow }) {
  const { t } = usePreferences()
  const uncovered = row.notOnEstimateQty ?? 0
  if (uncovered <= 0) return null
  return (
    <p className="m-0 mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <StatusChip tone="attention">{t('Not on an estimate')}</StatusChip>
      {uncovered < row.qty ? (
        <span dir="ltr" className="font-mono">
          {uncovered} / {row.qty}
        </span>
      ) : null}
    </p>
  )
}

/** Said above a new invoice for a job: the parts issued to it that no approved
 *  estimate line covers, and so are not in the lines pulled from the estimate.
 *  It warns; it adds nothing to the invoice and stops nothing. */
export function UnquotedPartsNotice({ jobRef }: { jobRef: string }) {
  const { t } = usePreferences()
  const read = useIssuedParts(jobRef)
  if (!isLive) return null
  if (read.isError) {
    return (
      <p role="status" className="m-0 rounded border border-border bg-chip px-3 py-2 text-[13px] text-body">
        {t('The parts issued to this job could not be read, so check them before invoicing.')}
      </p>
    )
  }
  const rows = (read.data?.rows ?? []).filter((row) => row.notOnEstimateQty > 0)
  if (rows.length === 0) return null
  return (
    <section
      role="status"
      aria-label={t('Issued parts not on an estimate')}
      className="flex flex-col gap-1 rounded border border-border bg-tint-orange px-3 py-2"
    >
      <p className="m-0 flex items-start gap-1.5 text-[13px] font-semibold text-salis-orange-ink">
        <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
        {t('These parts were issued to the job but are not on an approved estimate. Add them to the invoice if the customer should pay for them.')}
      </p>
      <IssuedPartRows rows={rows} />
    </section>
  )
}

/** The issued parts as a list: what was asked for, the SKU it was issued
 *  under, and how many.
 *
 *  No price: a part request carries none. What the job was billed is on the
 *  invoice, and the money is on the totals card. A part the server found on no
 *  approved estimate line is labelled, because it can leave unbilled. */
export function IssuedPartRows({ rows }: { rows: readonly IssuedRow[] }) {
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
            <NotOnEstimate row={row} />
          </div>
          <span className="flex-shrink-0 font-mono text-xs text-muted" dir="ltr">
            ×{row.qty}
          </span>
        </li>
      ))}
    </ul>
  )
}
