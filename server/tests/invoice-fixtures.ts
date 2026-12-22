/** The customers, invoices and ledger rows the money suites share
 *  (tasks 1.6.1, 1.6.2 and 1.9.1).
 *
 *  Each suite starts its own harness and asks this module for the fixtures it
 *  needs, so the three suites read the same rows the same way and a change to
 *  one fixture cannot silently change another's meaning.
 */
import { sql } from 'drizzle-orm'
import { ACCOUNT_ROLES } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

/** The invoice line every suite bills: one hour of labour. */
export const LINES = [{ description: 'Brake service labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }]

export interface Customer {
  _id: string
  name: string
  totalSpentHalalas: number
}

export interface Invoice {
  _id: string
  id: string
  status: string
  totalHalalas: number
  paidHalalas: number
  creditedHalalas: number
  creditAppliedHalalas: number
  balanceHalalas: number
}

export interface CreditNote {
  _id: string
  status: string
  totalHalalas: number
  appliedToReceivableHalalas: number
  refundableHalalas: number
}

/** A journal entry's lines, as the ledger holds them. */
export interface LedgerLine {
  account_code: string
  /** The five-class balance sheet the account belongs to. */
  type: string
  account_type: string
  tax_id: string | null
  debit_halalas: string
  credit_halalas: string
}

/** The fixtures, bound to one harness. */
export function invoiceFixtures(harness: Harness) {
  const api = client(harness)

  /** A read on the platform connection, as the suites write them. */
  const rows = async <T>(statement: ReturnType<typeof sql>): Promise<T[]> =>
    withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])

  /** The balance of a chart-of-accounts code, as the ledger holds it. */
  const accountBalance = async (code: string): Promise<number> => {
    const [row] = await rows<{ balance_halalas: string }>(
      sql`select balance_halalas from chart_of_accounts where code = ${code} and org_id = ${SEED.orgId} and deleted_at is null`,
    )
    return Number(row?.balance_halalas ?? 0)
  }

  /** The lines of the entry a document posted. */
  const entryLines = async (source: string, sourceId: string): Promise<LedgerLine[]> =>
    rows<LedgerLine>(sql`
      select l.account_code, a.type, a.account_type, l.tax_id,
             l.debit_halalas, l.credit_halalas
        from journal_entries e
        join journal_lines l on l.journal_entry_id = e.id and l.org_id = e.org_id
        join chart_of_accounts a on a.id = l.account_id and a.org_id = l.org_id
       where e.org_id = ${SEED.orgId}
         and e.source = ${source} and e.source_id = ${sourceId}
         and e.deleted_at is null and l.deleted_at is null
       order by l.sort`)

  /** The accounts an invoice's own entry named, read from that entry: the
   *  income account its lines charged, the tax they added and the receivable
   *  they debited. A posting resolves its accounts by role, so a suite reads
   *  the accounts the entry actually used rather than naming a code the seed
   *  may map elsewhere. */
  const accountsOf = async (
    invoiceId: string,
  ): Promise<{ income: string; tax: string; taxId: string; taxAmount: number; receivable: string }> => {
    const lines = await entryLines('invoice', invoiceId)
    const income = lines.find((l) => l.type === 'Revenue' && Number(l.credit_halalas) > 0)
    const tax = lines.find((l) => l.tax_id !== null && l.type === 'Liabilities')
    const receivable = lines.find((l) => l.account_type === 'asset_receivable' && Number(l.debit_halalas) > 0)
    if (!income || !tax || !receivable) throw new Error('the invoice did not post the accounts this suite reads')
    return {
      income: income.account_code,
      tax: tax.account_code,
      taxId: tax.tax_id as string,
      taxAmount: Number(tax.credit_halalas),
      receivable: receivable.account_code,
    }
  }

  /** The account a tax's reversal goes to: the tax's own refund account when
   *  it has one, else the account the tax charges. */
  const taxReversalCode = async (taxId: string): Promise<string> => {
    const [row] = await rows<{ code: string }>(sql`
      select coalesce(r.code, a.code) as code
        from account_taxes t
        join chart_of_accounts a on a.id = t.account_id and a.org_id = t.org_id
        left join chart_of_accounts r on r.id = t.refund_account_id and r.org_id = t.org_id
       where t.org_id = ${SEED.orgId} and t.id = ${taxId}`)
    if (!row) throw new Error(`the tax ${taxId} has no live account`)
    return row.code
  }

  /** The account a posting role points at today, as the settings map it. */
  const roleAccountCode = async (role: (typeof ACCOUNT_ROLES)[number]['role']): Promise<string> => {
    const entry = ACCOUNT_ROLES.find((r) => r.role === role)
    if (!entry) throw new Error(`no such posting role: ${role}`)
    const [row] = await rows<{ code: string }>(sql`
      select a.code
        from company_accounting_settings s
        join chart_of_accounts a on a.id = s.${sql.raw(entry.column)} and a.org_id = s.org_id
       where s.org_id = ${SEED.orgId} and s.deleted_at is null and a.deleted_at is null`)
    if (!row) throw new Error(`the organization maps no account to the ${role} role`)
    return row.code
  }

  /** What the customer list says a customer has spent. */
  const spentOf = async (customerId: string): Promise<number> => {
    const res = await api('accountant').get('/api/v1/customers', undefined, { query: { pageSize: 200 } })
    const list = (expectStatus(res, 200) as { rows: Customer[] }).rows
    return Number(list.find((row) => row._id === customerId)?.totalSpentHalalas ?? 0)
  }

  /** A customer of the seeded organization. */
  const aCustomer = async (): Promise<Customer> => {
    const res = await api('accountant').get('/api/v1/customers', undefined, { query: { pageSize: 200 } })
    const list = (expectStatus(res, 200) as { rows: Customer[] }).rows
    const customer = list[0]
    if (!customer) throw new Error('the seed carries no customer to bill')
    return customer
  }

  /** An issued invoice for the customer, unpaid. */
  const issuedInvoice = async (customer: Customer): Promise<Invoice> => {
    const created = await api('accountant').post(
      '/api/v1/invoices',
      undefined,
      { customerId: customer._id, customerName: customer.name, dueDate: '2027-01-31', lines: LINES },
      { headers: { 'idempotency-key': idemKey('spend') } },
    )
    const draft = expectStatus(created, 201) as Invoice
    const issued = await api('accountant').post('/api/v1/invoices/:id/issue', { id: draft._id })
    return expectStatus(issued, 200) as Invoice
  }

  /** A payment on an invoice, as the owner takes it. */
  const pay = async (invoiceId: string, amountHalalas: number): Promise<void> => {
    const res = await api('owner').post(
      '/api/v1/invoices/:id/payments',
      { id: invoiceId },
      { amountHalalas, method: 'Cash' },
      { headers: { 'idempotency-key': idemKey('spendpay') } },
    )
    expectStatus(res, 201)
  }

  /** A credit note over the whole invoice, issued. */
  const creditWholeInvoice = async (invoiceId: string): Promise<CreditNote> => {
    const draft = expectStatus(
      await api('accountant').post(
        '/api/v1/invoices/:id/credit-notes',
        { id: invoiceId },
        { reasonCode: 'returned', reason: 'The work was returned.' },
      ),
      201,
    ) as CreditNote
    const issued = expectStatus(
      await api('accountant').post('/api/v1/credit-notes/:id/issue', { id: draft._id }),
      200,
    ) as CreditNote
    return issued
  }

  return {
    api,
    rows,
    accountBalance,
    entryLines,
    accountsOf,
    taxReversalCode,
    roleAccountCode,
    spentOf,
    aCustomer,
    issuedInvoice,
    pay,
    creditWholeInvoice,
  }
}

export type InvoiceFixtures = ReturnType<typeof invoiceFixtures>
