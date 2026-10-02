/** Every writable collection must have a writer, and every writer must point
 *  at a real writable collection.
 *
 *  The generic router resolves `def.writable ? WRITERS[def.key] : undefined`
 *  (routes/collections.ts:183) and silently registers no write routes when the
 *  writer is missing — F-039 shipped "Add Department" 404ing for every role,
 *  owner included, because `departments` was writable with no writer. The NS6
 *  sprint nearly repeated it at module scope: writers.ts imported sixteen
 *  contract schemas under stale names, which type-checked red but would have
 *  loaded as `undefined` create/update schemas at runtime. This file turns
 *  both failure modes into a named assertion instead of a quiet 404.
 */
import { describe, expect, it } from 'vitest'
import { COLLECTIONS } from '../src/registry'
import { WRITERS } from '../src/writers'

const writableKeys = COLLECTIONS.filter((def) => def.writable).map((def) => def.key)
const collectionKeys = new Set(COLLECTIONS.map((def) => def.key))

describe('WRITERS covers exactly the writable collections', () => {
  it('every writable collection has a writer', () => {
    const missing = writableKeys.filter((key) => !WRITERS[key])
    expect(missing, `writable collections with no WRITERS entry (F-039 class): ${missing.join(', ')}`).toEqual([])
  })

  it('every writer has usable create and update schemas and a toColumns', () => {
    const broken = writableKeys
      .filter((key) => WRITERS[key])
      .filter((key) => {
        const writer = WRITERS[key]
        return (
          typeof writer.create?.safeParse !== 'function' ||
          typeof writer.update?.safeParse !== 'function' ||
          typeof writer.toColumns !== 'function'
        )
      })
    expect(
      broken,
      `writers whose schemas are undefined or not zod (stale contract import?): ${broken.join(', ')}`
    ).toEqual([])
  })

  it('no writer is orphaned from the registry', () => {
    // A writer keyed to nothing in COLLECTIONS is dead weight at best and a
    // renamed-collection accident at worst; name it either way.
    const orphans = Object.keys(WRITERS).filter((key) => !collectionKeys.has(key))
    expect(orphans, `WRITERS keys with no collection: ${orphans.join(', ')}`).toEqual([])
  })

  it('a writer on a read-only collection is one of the known bespoke consumers', () => {
    // `writable: false` keeps the generic CRUD routes off while a bespoke
    // route drives the writer itself: supplierBills (routes/payables.ts:101,
    // draft-edit then post/pay/void — see registry.ts:2492) and
    // timeClockEntries (routes/time-clock.ts:370, punch/correct flows). A new
    // name landing here means either make the collection writable or add the
    // bespoke route to this list.
    const BESPOKE_ROUTE_WRITERS = ['supplierBills', 'timeClockEntries']
    const readOnly = Object.keys(WRITERS).filter((key) => {
      const def = COLLECTIONS.find((d) => d.key === key)
      return def !== undefined && !def.writable && !BESPOKE_ROUTE_WRITERS.includes(key)
    })
    expect(readOnly, `writers on non-writable collections with no bespoke route: ${readOnly.join(', ')}`).toEqual([])
  })
})
