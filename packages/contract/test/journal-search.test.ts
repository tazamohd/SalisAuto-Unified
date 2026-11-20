/** `journalSearchFacet` — the places a journal-entry search looks.
 *
 *  The vocabulary is the contract's; the columns behind it are the server's
 *  (`server/src/registry.ts`). The proof that each facet is *reachable* is
 *  `server/tests/journal-entry-search.test.ts`, which derives its cases from
 *  this list — so a facet added here without a column behind it fails there,
 *  in the ledger's own database, rather than in a user's search box.
 */
import { describe, expect, it } from 'vitest'
import { journalSearchFacet } from '../src/entities/journal-search'

describe('journalSearchFacet', () => {
  it('names the entry, the document behind it and the accounts it posted to', () => {
    expect(journalSearchFacet.options).toEqual([
      'code',
      'reference',
      'narration',
      'accountCode',
      'accountName',
      'lineNarration',
    ])
  })

  it('accepts every facet it names', () => {
    for (const facet of journalSearchFacet.options) {
      expect(journalSearchFacet.safeParse(facet).success, facet).toBe(true)
    }
  })

  it('is a closed set: a place no column backs is refused', () => {
    expect(journalSearchFacet.safeParse('journalTitle').success).toBe(false)
    expect(journalSearchFacet.safeParse('').success).toBe(false)
  })
})
