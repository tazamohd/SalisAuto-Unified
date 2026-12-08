import { afterEach } from 'vitest'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { fixtureRows, removeFixtureRows, replaceFixtureRows, seedFixtureRows } from '@/data/repository/mock'

/** Test-only fixture arrange/restore, shared by the suites that need a
 *  collection to hold exactly the rows their case is about.
 *
 *  The fixture store (`seedStores` in `src/data/repository/mock.ts`) is a
 *  module-level `WeakMap`, so a row a test seeds or removes outlives the test
 *  file that made it — vitest's `pool: 'forks'` reuses a process for several
 *  files, and the next file then sees a collection the previous one emptied.
 *  A suite that empties `chartOfAccounts` and leaves it empty makes the
 *  invoice register, the financial statements and the reports of the files
 *  that follow it fail, for reasons that have nothing to do with them.
 *
 *  So every arrange is undone: `arrange` captures what the collection held,
 *  and `afterEach` puts it back exactly as it was. The demo build is the same
 *  whatever order the files run in.
 *
 *  The rows are in the **wire** shape `present()` serves — `balance` and a
 *  capitalised `type` for a chart of accounts, not the column names of the
 *  table — because a row written in the table's own vocabulary renders blank.
 */

type Row = Record<string, unknown>

function collectionOf(key: CollectionKey): Collection<Row> {
  return (repository as unknown as Record<CollectionKey, Collection<Row>>)[key]
}

/** What one `arrange` took out, so it can be put back. */
interface Snapshot {
  collection: Collection<Row>
  before: Row[]
}

const snapshots: Snapshot[] = []

/** Empties a collection and seeds exactly the rows the case is about. */
export function arrange(key: CollectionKey, rows: Row[]): void {
  const collection = collectionOf(key)
  /* Capture what is there before touching it, so `afterEach` can put it
   * back — the demo rows included, with their identity intact. */
  const before = fixtureRows(collection)
  removeFixtureRows(collection, () => true)
  seedFixtureRows(collection, rows)
  snapshots.push({ collection, before })
}

afterEach(() => {
  for (const snapshot of snapshots.splice(0).reverse()) {
    /* `replaceFixtureRows` swaps the whole set, so the rows this arrange
     * seeded go with it and the captured ones come back. */
    replaceFixtureRows(snapshot.collection, snapshot.before)
  }
})
