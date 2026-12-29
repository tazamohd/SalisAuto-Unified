import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loading, ErrorState } from '@/components/ui/States'
import { useCollection, useRecord } from '@/data/useCollection'
import { RepositoryError } from '@/data/repository'
import { fetchEstimateLines, type EstimateLineRow } from '@/screens/workshop/api'
import { UnquotedPartsNotice } from '@/screens/workshop/issued-parts'
import type { JobRow } from '@/screens/workshop/stages'
import { usePreferences } from '@/providers/PreferencesProvider'
import { fromHalalas } from './money'
import { InvoiceCreateForm, type DraftLine } from './InvoiceCreate'

/** The job-card half of `/invoice-create` (P0-3/C1), split from the form file
 *  the same way the form's other helpers are one file each: this half owns
 *  the pull, the form owns the editor.
 *
 *  `/invoice-create?job=<ref>`: the card's **approved** estimate, pulled
 *  before the form mounts — the form's initial values are captured once, so
 *  the pull completes first and never re-mounts the editor under the user's
 *  typing. A card with no approved estimate still bills, from one empty
 *  line, only linked to the card. */

/** What `/invoice-create?job=<ref>` hands the form: the card to bill, its
 *  customer, and — when the card has an approved estimate — that estimate's
 *  lines as the starting draft. */
export interface JobPrefill {
  jobCardId: string
  jobCode: string | null
  customerId: string | null
  customerName: string
  estimateCode: string | null
  /** The estimate the lines came from, recorded on the invoice; null when the
   *  card has none approved. */
  estimateId: string | null
  lines: DraftLine[]
  /** The approved estimate's discount as the SAR text the form's discount
   *  field holds, or '' when it carried none — so the invoice bills what the
   *  customer approved, not the undiscounted line total. */
  discount: string
}

/** What a draft raised from a job card is linked to: the card, and the estimate
 *  whose lines it copied. */
export function jobLink(prefill?: JobPrefill): { jobCardId?: string; estimateId?: string } {
  if (!prefill?.jobCardId) return {}
  return { jobCardId: prefill.jobCardId, ...(prefill.estimateId ? { estimateId: prefill.estimateId } : {}) }
}

/** One approved estimate line as the editor holds it. Estimate lines are
 *  `part` or `labour` only; the invoice's `fee` has no source here. */
function draftFromEstimateLine(row: EstimateLineRow, index: number): DraftLine {
  return {
    key: index + 1,
    desc: row.description ?? '',
    kind: row.kind === 'labour' ? 'labour' : 'part',
    qty: String(row.qty ?? 1),
    /* Halalas → the SAR text the editor holds; `toHalalas` round-trips it
     * back exactly on submit. */
    unit: String(fromHalalas(row.unitPriceHalalas ?? 0)),
    partSku: row.partSku ?? '',
    taxId: '',
    incomeAccountId: '',
  }
}

/** An estimate's stored discount as the form's SAR text; '' for none. */
function discountText(halalas: unknown): string {
  const value = typeof halalas === 'number' ? halalas : Number(halalas ?? 0)
  return Number.isFinite(value) && value > 0 ? String(fromHalalas(value)) : ''
}

export function InvoiceFromJob({ jobRef }: { jobRef: string }) {
  const { t } = usePreferences()
  const job = useRecord('jobs', jobRef)
  const row = job.data as JobRow | undefined
  const jobId = row?._id ?? row?.id ?? null
  const estimates = useCollection('estimates', { filter: { jobCardId: jobId ?? '' } })
  const approved = useMemo(
    () =>
      (estimates.data ?? [])
        .filter((estimate) => estimate.status === 'approved')
        .sort((a, b) =>
          (b._updatedAt ?? b._createdAt ?? '').localeCompare(a._updatedAt ?? a._createdAt ?? ''),
        )[0],
    [estimates.data],
  )
  const lines = useQuery<{ rows: EstimateLineRow[] }, RepositoryError>({
    queryKey: ['estimate-lines', approved?._id],
    queryFn: () => fetchEstimateLines(approved?._id as string),
    enabled: Boolean(approved?._id),
    retry: false,
  })

  if (job.isLoading) return <Loading label={t('Loading the job card…')} />
  if (job.isError || !row) {
    return (
      <ErrorState
        title={t('Job card not found')}
        description={job.error?.message ?? t('No job card answers this link.')}
        onRetry={() => void job.refetch()}
      />
    )
  }
  if (estimates.isLoading || (approved != null && lines.isLoading)) {
    return <Loading label={t('Pulling the approved estimate…')} />
  }
  if (approved != null && lines.isError) {
    return (
      <ErrorState
        title={t('The approved estimate could not be read')}
        description={lines.error?.message}
        onRetry={() => void lines.refetch()}
      />
    )
  }

  const prefill: JobPrefill = {
    jobCardId: jobId ?? '',
    jobCode: row.id ?? null,
    customerId: row.customerId ?? null,
    customerName: row.cust ?? '',
    estimateCode: (approved?.id ?? approved?._id) ?? null,
    estimateId: approved?._id ?? null,
    lines: (lines.data?.rows ?? []).map(draftFromEstimateLine),
    discount: discountText(approved?.discountHalalas),
  }
  return (
    <>
      <UnquotedPartsNotice jobRef={jobId ?? jobRef} />
      <InvoiceCreateForm prefill={prefill} />
    </>
  )
}
