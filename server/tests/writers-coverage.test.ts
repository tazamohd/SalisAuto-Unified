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
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { COLLECTIONS } from '../src/registry'
import { WRITERS } from '../src/writers/writers'

/** Every hand-written router's source, concatenated. Read as text rather than
 *  imported because the question is which paths are *declared*, and booting the
 *  app to ask would need a database this file deliberately does not want. */
const ROUTES_DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'src', 'routes')
const ROUTE_SOURCE = fs
  .readdirSync(ROUTES_DIR)
  .filter((file) => file.endsWith('.ts'))
  .map((file) => fs.readFileSync(path.join(ROUTES_DIR, file), 'utf8'))
  .join('\n')

/** `writable` collections the generic router actually serves. A `bespoke`
 *  collection is skipped outright — `registerCollectionRoutes` does
 *  `if (def.bespoke) continue` (routes/collections.ts:180) before it ever
 *  resolves `WRITERS[def.key]`, because generating the uniform routes beside a
 *  bespoke router would double-register the same URLs and refuse to boot. So a
 *  missing writer there cannot produce the silent F-039 404 this file guards:
 *  the write route exists, it is just declared by hand. `rbacMatrix` is the
 *  first of these (registry.ts:3306-3307 — `writable` and `bespoke`), served by
 *  `routes/rbac-matrix.ts` with its own contract schemas, `admin` gate and
 *  audit, and covered by `rbac-matrix-enforcement.test.ts`.
 *
 *  Keeping them out of the assertion rather than giving them a dead WRITERS
 *  entry also keeps the third case below honest: a writer no code path reads is
 *  exactly the "dead weight at best" it names. */
const genericWritableKeys = COLLECTIONS.filter((def) => def.writable && !def.bespoke).map((def) => def.key)
const writableKeys = COLLECTIONS.filter((def) => def.writable).map((def) => def.key)
const collectionKeys = new Set(COLLECTIONS.map((def) => def.key))

describe('WRITERS covers exactly the writable collections', () => {
  it('every writable collection the generic router serves has a writer', () => {
    const missing = genericWritableKeys.filter((key) => !WRITERS[key])
    expect(missing, `writable collections with no WRITERS entry (F-039 class): ${missing.join(', ')}`).toEqual([])
  })

  it('every bespoke writable collection has a route module of its own', () => {
    /* The flip side of the exemption above: a `bespoke` collection earns it by
     * actually declaring routes somewhere. Without this, flipping `bespoke` on
     * would silence the F-039 check instead of explaining it. */
    const bespokeWritable = COLLECTIONS.filter((def) => def.writable && def.bespoke)
    const unserved = bespokeWritable.filter((def) => !ROUTE_SOURCE.includes(`'/${def.path}'`))
    expect(
      unserved.map((def) => def.key),
      `bespoke writable collections with no route declared for their path: ${unserved.map((d) => `${d.key} (/${d.path})`).join(', ')}`,
    ).toEqual([])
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
