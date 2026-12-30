import { vi } from 'vitest'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'

/** The fixture repository refuses every write (D1, `data/repository/mock.ts`):
 *  a save the next reload would contradict is not a save. A component test
 *  that walks a form end to end — fill it, submit, see the row, move it on —
 *  needs something to stand where the server stands. This is that, for one
 *  collection and one test: `create` stores the row the way a live create
 *  returns it (through `seedFixtureRows`, so it carries `_id` and
 *  `_version`), and `update` merges the patch into the stored row and bumps
 *  its version. Both are spies, so a test can still assert on what was sent;
 *  `restoreMocks` in vitest.config.ts puts the refusal back after each test.
 *
 *  It stores what the screen sent and nothing more. Anything the server
 *  derives (a status default, a document number) the screen must send or
 *  read back some other way, and a test that needs it should say so. */
export function acceptFixtureWrites(key: CollectionKey) {
  const collection = (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key]
  const create = vi
    .spyOn(collection, 'create')
    .mockImplementation(async (input) => seedFixtureRows(collection, [input as Record<string, unknown>])[0]!)
  const update = vi.spyOn(collection, 'update').mockImplementation(async (id, patch) => {
    /* `get` hands back the stored row itself, so the merge lands in the store. */
    const row = await collection.get(id)
    const version = typeof row._version === 'number' ? row._version : 1
    return Object.assign(row, patch, { _version: version + 1, _updatedAt: new Date().toISOString() })
  })
  return { create, update }
}
