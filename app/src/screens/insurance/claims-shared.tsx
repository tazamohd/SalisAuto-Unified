import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import type { InsuranceClaimRow, InsurancePolicyRow } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the four claim screens share — `Insurance-Claims` (the list),
 *  `ClaimDetail`, `ClaimSubmit` and `Claim-Settlement`, the workshop-flow
 *  boards `Claims`, `ClaimDetail`, `ClaimSubmit` and `ClaimSettlement`.
 *
 *  Kept to what is genuinely common: the claim's route key, the policy join
 *  (a claim row names its policy, the policy names the holder and the insurer
 *  the boards draw), the desktop breadcrumb and the phone sub-header. */

/** The id a claim is addressed by on the server: the ULID, or the claim number
 *  the generic router also resolves (`codeColumn: 'claimNumber'`). */
export const claimKey = (claim: Pick<InsuranceClaimRow, '_id' | 'claimNumber'>): string =>
  claim._id ?? claim.claimNumber

export const claimHref = (claim: Pick<InsuranceClaimRow, '_id' | 'claimNumber'>): string =>
  `/claims/detail?id=${encodeURIComponent(claimKey(claim))}`

/** The open claims: filed and not yet decided, or approved and not yet paid. */
export const OPEN_STATUSES: readonly InsuranceClaimRow['status'][] = ['submitted', 'under_review', 'approved']

/** Policies by id, for the holder and insurer columns. One page at the
 *  ceiling, the same read the settlement screen makes of the claims; a claim
 *  whose policy is not on it falls back to the policy number the row carries,
 *  never to a guessed name. */
export function usePolicyIndex(): ReadonlyMap<string, InsurancePolicyRow> {
  const policies = useCollection('insurancePolicies', { pageSize: MAX_PAGE_SIZE })
  const rows = (policies.data ?? []) as readonly InsurancePolicyRow[]
  const index = new Map<string, InsurancePolicyRow>()
  for (const p of rows) if (p._id) index.set(p._id, p)
  return index
}

/** The desktop breadcrumb: a trail of links, the current page last. */
export function ClaimsCrumbs({ trail, current }: { trail: readonly [string, string][]; current: ReactNode }) {
  const { t } = usePreferences()
  return (
    <nav aria-label={t('Breadcrumb')} className="flex flex-wrap items-center gap-2 text-sm text-muted">
      {trail.map(([to, label]) => (
        <span key={to} className="flex items-center gap-2">
          <Link to={to} className="text-muted no-underline hover:text-salis-blue">
            {t(label)}
          </Link>
          <span aria-hidden>/</span>
        </span>
      ))}
      <span aria-current="page" className="font-semibold text-heading">
        {current}
      </span>
    </nav>
  )
}

/** A secondary action drawn as a link (the board's bordered button that goes
 *  to another screen). */
export const LINK_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-4 text-[14px] font-semibold text-heading no-underline hover:border-salis-blue'
