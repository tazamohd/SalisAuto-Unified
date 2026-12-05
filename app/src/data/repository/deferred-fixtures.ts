import { ENDPOINTS, type CollectionKey, type Repository } from './collections'
import type { Collection, MutationOptions, Paged, Query } from './types'

/* One slice of `../repository.ts`, the module every importer uses. The
 * deferred handle on the fixture backend. */

/* -------------------------------------------------- deferred fixture access */

/** The fixture backend, behind a dynamic import.
 *
 *  `./mock` is the only runtime reader of `../generated/tables` — every other
 *  importer of that module uses it in `typeof T.X` positions, which TypeScript
 *  erases. So the fixture rows reached the entry chunk through exactly one
 *  edge: `active.ts` resolving `httpRepository ?? mockRepository` at module
 *  scope, which made the tables part of first paint on every build, live ones
 *  included. Measured on `SALIS_BUILD_KIND=test` at 58eabc88d, cutting that
 *  edge takes the entry chunk from 315,083 bytes to 280,112 — 34,971 bytes of
 *  first paint, of which `generated/tables.ts` is 38,622 bytes of generated
 *  fixture rows at source — against a 300 kB (307,200 byte) budget the entry
 *  had grown 7,883 bytes past.
 *
 *  Nothing about a fixture row is needed to paint: it is read by a screen's
 *  first query, after the shell is up. So the rows move to their own async
 *  chunk and this module stands in for them until it arrives.
 *
 *  Every `Collection` method already returns a `Promise`, so deferring costs
 *  no API change: a call made before the chunk lands awaits the import and
 *  then the real method, and one made after awaits an already-resolved
 *  promise. There is no synchronous path through a `Collection` for this to
 *  break.
 *
 *  This is the "shard it, don't widen the gate" answer `scripts/check-bundle.mjs`
 *  asks for, rather than an entry-chunk allowance — which that script cannot
 *  express anyway. */

let loaded: Repository | null = null
let pending: Promise<Repository> | null = null

/** Resolve the fixture backend, importing it on first use.
 *
 *  Cached two ways on purpose. `pending` makes concurrent first calls — the
 *  usual case, a screen firing several queries in one render — share one
 *  import. `loaded` then lets later calls skip the promise machinery, and
 *  keeps the collection identity stable so react-query's cache keys hold. */
function fixtures(): Promise<Repository> {
  if (loaded) return Promise.resolve(loaded)
  pending ??= import('./mock').then((module) => {
    loaded = module.mockRepository
    return loaded
  })
  return pending
}

/** The fixture collection behind a deferred one, for `./mock`'s own test-only
 *  seed helpers.
 *
 *  `seedFixtureRows` keys its row stores by collection object, and under the
 *  fixtures `repository.customers` is now a deferred collection rather than
 *  the mock's own. The helpers live in `./mock`, so by the time one runs the
 *  real backend is loaded and this map is all they need to get to it — which
 *  is why this is a plain lookup and not another promise.
 *
 *  A `WeakMap` rather than a field on the collection: it keeps the deferred
 *  objects structurally identical to the mock's and the HTTP client's, so
 *  `Object.keys` parity and anything else that walks a collection sees no
 *  extra surface. */
const deferredCollections = new WeakMap<object, CollectionKey>()

/** The key a deferred collection stands for, or `undefined` if it is not one. */
export function deferredCollectionKey(collection: object): CollectionKey | undefined {
  return deferredCollections.get(collection)
}

function deferredCollection<TRow>(key: CollectionKey): Collection<TRow> {
  const of = async (): Promise<Collection<TRow>> =>
    (await fixtures())[key] as unknown as Collection<TRow>

  const collection: Collection<TRow> = {
    async list(query?: Query): Promise<Paged<TRow>> {
      return (await of()).list(query)
    },
    async get(id: string): Promise<TRow> {
      return (await of()).get(id)
    },
    async create(input: Partial<TRow>, options?: MutationOptions): Promise<TRow> {
      return (await of()).create(input, options)
    },
    async update(id: string, patch: Partial<TRow>, options?: MutationOptions): Promise<TRow> {
      return (await of()).update(id, patch, options)
    },
    async delete(id: string): Promise<void> {
      return (await of()).delete(id)
    },
    async bulkCreate(inputs: readonly Partial<TRow>[]): Promise<TRow[]> {
      return (await of()).bulkCreate(inputs)
    },
    async bulkUpdate(ids: readonly string[], patch: Partial<TRow>): Promise<TRow[]> {
      return (await of()).bulkUpdate(ids, patch)
    },
    async bulkDelete(ids: readonly string[]): Promise<void> {
      return (await of()).bulkDelete(ids)
    },
  }

  deferredCollections.set(collection, key)
  return collection
}

/** The fixture backend as a `Repository`, every collection deferred.
 *
 *  Built from `ENDPOINTS` for the same reason `createHttpRepository` is: it is
 *  the one runtime list of collection keys, so the three backends cannot drift
 *  apart in which collections they carry. `collections.ts` reads
 *  `../generated/tables` only in type positions, so naming the keys this way
 *  pulls none of the rows back in. */
export const deferredFixtureRepository: Repository = Object.fromEntries(
  Object.keys(ENDPOINTS).map((key) => [key, deferredCollection(key as CollectionKey)]),
) as unknown as Repository
