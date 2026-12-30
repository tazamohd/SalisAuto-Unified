/** Financial-product aggregates: every query behind the Insurance and Loan
 *  report sources (`GET /insurance/claims/summary`, `GET /loans/summary`).
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and runs
 *  one aggregate in SQL over the whole tenant scope, so RLS narrows it and no
 *  page is ever summed on the client. Sums come back as the driver gives them
 *  (bigint as a string, count as a number); the service turns them into
 *  numbers of halalas.
 */
import { sql, type SQL } from 'drizzle-orm'
import { insuranceClaims, loanContracts, loanRepayments } from '../../db/schema'
import type { Tx } from '../../db/tenant'

/** A numeric aggregate as the driver returns it. */
export type DriverNumber = number | string | null

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ─────────────────────────────────────────────────────────── insurance */

export async function claimTotals(tx: Tx) {
  const [totals] = await rows<{
    count: DriverNumber
    claimed: DriverNumber
    approved: DriverNumber
    paid: DriverNumber
  }>(tx, sql`
    select
      count(*)::int                                                          as count,
      coalesce(sum(${insuranceClaims.amountClaimedHalalas}), 0)::bigint      as claimed,
      coalesce(sum(${insuranceClaims.amountApprovedHalalas}), 0)::bigint     as approved,
      coalesce(sum(${insuranceClaims.amountApprovedHalalas})
        filter (where ${insuranceClaims.status} = 'paid'), 0)::bigint        as paid
    from ${insuranceClaims}
    where ${insuranceClaims.deletedAt} is null
  `)
  return totals
}

export function claimsByStatus(tx: Tx) {
  return rows<{
    status: string
    count: DriverNumber
    claimed: DriverNumber
    approved: DriverNumber
  }>(tx, sql`
    select
      ${insuranceClaims.status}                                             as status,
      count(*)::int                                                         as count,
      coalesce(sum(${insuranceClaims.amountClaimedHalalas}), 0)::bigint     as claimed,
      coalesce(sum(${insuranceClaims.amountApprovedHalalas}), 0)::bigint    as approved
    from ${insuranceClaims}
    where ${insuranceClaims.deletedAt} is null
    group by ${insuranceClaims.status}
    order by ${insuranceClaims.status}
  `)
}

/* ─────────────────────────────────────────────────────────────── loans */

export async function loanContractTotals(tx: Tx) {
  const [contracts] = await rows<{
    count: DriverNumber
    principal: DriverNumber
    instalment: DriverNumber
  }>(tx, sql`
    select
      count(*)::int                                                          as count,
      coalesce(sum(${loanContracts.principalHalalas}), 0)::bigint            as principal,
      coalesce(sum(${loanContracts.monthlyInstalmentHalalas}), 0)::bigint    as instalment
    from ${loanContracts}
    where ${loanContracts.deletedAt} is null
  `)
  return contracts
}

/** Scheduled, collected, outstanding (the unpaid portion of every scheduled
 *  repayment) and overdue, over every repayment in scope. */
export async function loanRepaymentTotals(tx: Tx) {
  const [repayments] = await rows<{
    due: DriverNumber
    paid: DriverNumber
    outstanding: DriverNumber
    overdue: DriverNumber
  }>(tx, sql`
    select
      coalesce(sum(${loanRepayments.amountDueHalalas}), 0)::bigint           as due,
      coalesce(sum(${loanRepayments.amountPaidHalalas}), 0)::bigint          as paid,
      coalesce(sum(${loanRepayments.amountDueHalalas} - ${loanRepayments.amountPaidHalalas}), 0)::bigint as outstanding,
      coalesce(sum(${loanRepayments.amountDueHalalas} - ${loanRepayments.amountPaidHalalas})
        filter (where ${loanRepayments.status} = 'overdue'), 0)::bigint      as overdue
    from ${loanRepayments}
    where ${loanRepayments.deletedAt} is null
  `)
  return repayments
}

export function loanContractsByStatus(tx: Tx) {
  return rows<{ status: string; count: DriverNumber; principal: DriverNumber }>(tx, sql`
    select
      ${loanContracts.status}                                               as status,
      count(*)::int                                                         as count,
      coalesce(sum(${loanContracts.principalHalalas}), 0)::bigint           as principal
    from ${loanContracts}
    where ${loanContracts.deletedAt} is null
    group by ${loanContracts.status}
    order by ${loanContracts.status}
  `)
}
