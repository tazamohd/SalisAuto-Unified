import { repository } from '@/data/repository'
import { MAX_PAGE_SIZE } from '@/data/useCollection'
import { halalasOf, type DraftLine } from './ledger-api'

/** A cash or bank account an entry would take below zero (FI6). */
export interface BelowZero {
  code: string
  name: string
  nameAr: string
  nowHalalas: number
  afterHalalas: number
}

interface CashAccount {
  code: string
  name: string
  nameAr?: string
  balanceHalalas?: number
}

/** Every cash and bank account, with its balance as the server holds it at this
 *  moment. The filter is the server's, and the pages are read to the end, so an
 *  account past the first page is not missed. */
export async function readCashAccounts(): Promise<CashAccount[]> {
  const accounts: CashAccount[] = []
  for (let page = 1; ; page += 1) {
    const { rows } = await repository.chartOfAccounts.list({
      filter: { accountType: 'asset_cash' },
      pageSize: MAX_PAGE_SIZE,
      page,
    })
    accounts.push(...rows)
    if (rows.length < MAX_PAGE_SIZE) return accounts
  }
}

/** The accounts these lines would leave below zero. Lines on one account net
 *  off, as the ledger's own posting nets them (`server/src/accounting/posting.ts`),
 *  and cash is an asset, so a debit raises it. An entry that puts money into an
 *  account already below zero is not what took it there, and is not named. */
export function accountsBelowZero(accounts: readonly CashAccount[], lines: readonly DraftLine[]): BelowZero[] {
  return accounts.flatMap((account) => {
    const change = lines
      .filter((line) => line.accountCode.trim() === account.code)
      .reduce((sum, line) => sum + (halalasOf(line.debit) ?? 0) - (halalasOf(line.credit) ?? 0), 0)
    const nowHalalas = account.balanceHalalas ?? 0
    const afterHalalas = nowHalalas + change
    if (change >= 0 || afterHalalas >= 0) return []
    return [{ code: account.code, name: account.name, nameAr: account.nameAr || account.name, nowHalalas, afterHalalas }]
  })
}
