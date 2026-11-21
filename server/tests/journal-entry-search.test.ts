/** Searching the general ledger.
 *
 *  The Journal Entries screen searches on the server, and the search reaches
 *  the lines an entry posted to as well as the entry's own header. A
 *  bookkeeper remembers a posting by the accounts it hit and the document
 *  behind it, and neither word is on the header — so a search that reads only
 *  `code`, `ref` and `narration` cannot find an entry by "Accounts Payable"
 *  or by the purchase order behind it.
 *
 *  **The contract names the places a journal-entry search looks**
 *  (`journalSearchFacet`), and this file keeps that promise: every facet is
 *  answered by a search through the API. A facet added to the contract
 *  without a column behind it fails here rather than in a user's ledger, and
 *  the terms below are deliberately unique to one facet each — a term that
 *  appeared in two columns would pass a test that proved nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { inArray } from 'drizzle-orm'
import { ulid } from 'ulid'
import { journalSearchFacet, type JournalSearchFacet } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { chartOfAccounts, journalEntries, journalLines } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'
import { client } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

/** The entry every facet must find. Its words are unique to one column each:
 *  the reference is nowhere in the narration, the narration names no account,
 *  and the account words are on the lines, not on the header. */
const ENTRY_A = {
  code: 'JE-2026-9001',
  ref: 'BILL-2026-9001',
  narration: 'Purchase of brake pads from Al Yamama Auto Parts',
}
/** A second entry, so a search has something to *not* find. */
const ENTRY_B = {
  code: 'JE-2026-9002',
  ref: 'PO-2026-9002',
  narration: 'Goods received for the workshop shelves',
}
/** Filler entries, so the ledger holds more than one page and a search can be
 *  shown to reach past the first one. */
const FILLERS = 30
const LAST_FILLER = `JE-2026-${9100 + FILLERS}`

/** The term that reaches each facet — and only that facet. */
const FACET_TERM: Record<JournalSearchFacet, string> = {
  code: ENTRY_A.code,
  reference: ENTRY_A.ref,
  narration: 'Al Yamama',
  /* On the line, not on the header: both entries post to 2000. */
  accountCode: '2000',
  /* The chart's name for the account the line hit. */
  accountName: 'Accounts Payable',
  /* The line's own note. */
  lineNarration: 'PO261019323',
}

interface EntryRow {
  id: string
  ref: string
  narration: string
}

interface ListBody {
  rows: EntryRow[]
  page: { total: number; pageSize: number; totalIsLowerBound: boolean }
}

async function search(term: string): Promise<ListBody> {
  const reply = await api('accountant').get('/api/v1/accounting/journal-entries', undefined, {
    query: { q: term, pageSize: 50 },
  })
  expect(reply.status, reply.text).toBe(200)
  return reply.body as ListBody
}

const codes = (body: ListBody) => body.rows.map((row) => row.id)

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)

  /* The seed writes headers only — `journal_lines` is written by the posting
   * path — so the lines a search reads are written here, by hand, the way a
   * posting writes them: a balanced pair, one per side. */
  await withAuthPlane(harness.handle.db, async (tx) => {
    const accounts = await tx
      .select({ id: chartOfAccounts.id, code: chartOfAccounts.code })
      .from(chartOfAccounts)
      .where(inArray(chartOfAccounts.code, ['1000', '1200', '2000']))
    const byCode = new Map(accounts.map((a) => [a.code, a.id]))
    const account = (code: string) => {
      const id = byCode.get(code)
      if (!id) throw new Error(`the seed carries no account ${code}`)
      return id
    }

    const base = {
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      createdBy: SEED.systemUserId,
      updatedBy: SEED.systemUserId,
    }

    const entryA = { ...base, id: ulid(), code: ENTRY_A.code, entryDate: '2026-07-22', ref: ENTRY_A.ref, narration: ENTRY_A.narration, debitHalalas: 45_000, creditHalalas: 45_000, status: 'draft' }
    const entryB = { ...base, id: ulid(), code: ENTRY_B.code, entryDate: '2026-07-23', ref: ENTRY_B.ref, narration: ENTRY_B.narration, debitHalalas: 12_800, creditHalalas: 12_800, status: 'draft' }
    /* Ordered by their own timestamps, so the ledger's default order
     * (`createdAt`, then id) is the order they were written in. */
    const fillers = Array.from({ length: FILLERS }, (_, index) => ({
      ...base,
      id: ulid(),
      code: `JE-2026-${9101 + index}`,
      entryDate: '2026-07-24',
      ref: null,
      narration: `Filler entry ${index + 1}`,
      debitHalalas: 0,
      creditHalalas: 0,
      status: 'draft',
      createdAt: new Date(Date.UTC(2027, 0, 1, 0, 0, index)),
    }))

    await tx.insert(journalEntries).values([entryA, entryB, ...fillers])

    await tx.insert(journalLines).values([
      { ...base, id: ulid(), journalEntryId: entryA.id, accountId: account('2000'), accountCode: '2000', debitHalalas: 45_000, creditHalalas: 0, narration: null, sort: 0 },
      { ...base, id: ulid(), journalEntryId: entryA.id, accountId: account('1000'), accountCode: '1000', debitHalalas: 0, creditHalalas: 45_000, narration: 'PO261019323 brake pads', sort: 1 },
      { ...base, id: ulid(), journalEntryId: entryB.id, accountId: account('1200'), accountCode: '1200', debitHalalas: 12_800, creditHalalas: 0, narration: null, sort: 0 },
      { ...base, id: ulid(), journalEntryId: entryB.id, accountId: account('2000'), accountCode: '2000', debitHalalas: 0, creditHalalas: 12_800, narration: null, sort: 1 },
    ])
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('the journal-entry search reaches every facet the contract names', () => {
  for (const facet of journalSearchFacet.options) {
    it(`finds an entry by its ${facet}`, async () => {
      const body = await search(FACET_TERM[facet])
      expect(codes(body)).toContain(ENTRY_A.code)
    })
  }
})

describe('the journal-entry search reads the lines of the entry it finds', () => {
  it('finds both entries that posted to account 2000', async () => {
    const body = await search(FACET_TERM.accountCode)
    expect(codes(body).sort()).toEqual([ENTRY_A.code, ENTRY_B.code].sort())
  })

  it('finds by the account name in the chart', async () => {
    const body = await search(FACET_TERM.accountName)
    expect(codes(body).sort()).toEqual([ENTRY_A.code, ENTRY_B.code].sort())
  })

  it('does not match an account the entry did not post to', async () => {
    /* `Cash & Bank` is on entry A's line only, and `Inventory` on entry B's.
     * (The seeded entry JE-2026-0086 also answers "Inventory" — its narration
     * says "Parts inventory purchase", which is the header search working, not
     * the account one — so the assertion is about entry A, not about the
     * count.) */
    const cash = await search('Cash & Bank')
    expect(codes(cash)).toEqual([ENTRY_A.code])

    const stock = await search('Inventory')
    expect(codes(stock)).toContain(ENTRY_B.code)
    expect(codes(stock)).not.toContain(ENTRY_A.code)
  })

  it('reports the number of matching entries, not the number on the page', async () => {
    const body = await search(FACET_TERM.accountCode)
    expect(body.page.total).toBe(2)
  })
})

describe('the journal-entry search reaches past the first page', () => {
  it('finds an entry the first page does not hold', async () => {
    const first = await api('accountant').get('/api/v1/accounting/journal-entries', undefined, {
      query: { pageSize: 25 },
    })
    expect(first.status, first.text).toBe(200)
    expect((first.body as ListBody).rows.map((row) => row.id)).not.toContain(LAST_FILLER)

    const body = await search(LAST_FILLER)
    expect(codes(body)).toEqual([LAST_FILLER])
    expect(body.page.total).toBe(1)
  })
})

describe('a journal-entry search that matches nothing', () => {
  it('answers with no rows and a total of zero', async () => {
    const body = await search('no such posting anywhere')
    expect(body.rows).toHaveLength(0)
    expect(body.page.total).toBe(0)
  })
})

describe('the journal-entry search is the accountant\'s to make', () => {
  it('is refused to a role without view on accounting', async () => {
    const reply = await api('technician').get('/api/v1/accounting/journal-entries', undefined, {
      query: { q: 'Al Yamama' },
    })
    expect(reply.status, reply.text).toBe(403)
  })
})
