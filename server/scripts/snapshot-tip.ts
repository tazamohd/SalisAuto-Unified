/** Records the migration tip's snapshot from `src/db/schema/` — `npm run db:snapshot`.
 *
 *  Most migrations here are hand-written (RLS policies, triggers and CHECKs
 *  are SQL drizzle-kit does not model), so `drizzle-kit generate` is not what
 *  writes them, and nothing recorded the resulting schema as a snapshot. With
 *  `drizzle/meta/` stuck at an old snapshot, the next `generate` would diff
 *  `src/db/schema/` against a state the database left long ago and emit
 *  `ADD COLUMN`s for columns that already exist — which aborts the whole
 *  migration run on the first `42701`.
 *
 *  So after writing a migration by hand and its journal entry, run this. It
 *  serialises `src/db/schema/` exactly as drizzle-kit would (`generateDrizzleJson`
 *  from `drizzle-kit/api`, the same serializer `generate` uses) and writes it
 *  as `meta/<tip idx>_snapshot.json`, chained to the previous snapshot.
 *  Re-running it keeps the file's own `id`, so it is idempotent.
 *
 *  `npm run check-migrations` fails when the tip has no snapshot or when
 *  `generate` would still produce a migration — so a hand-written migration
 *  that disagrees with `src/db/schema/` is caught there, not by the next person to
 *  run `generate`. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateDrizzleJson } from 'drizzle-kit/api'
import * as schema from '../src/db/schema'

const SERVER = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const META = path.join(SERVER, 'drizzle', 'meta')

const journal = JSON.parse(fs.readFileSync(path.join(META, '_journal.json'), 'utf8')) as {
  entries: Array<{ idx: number; tag: string }>
}
const tip = journal.entries.at(-1)
if (!tip) throw new Error('drizzle/meta/_journal.json has no entries')

const name = (idx: number) => `${String(idx).padStart(4, '0')}_snapshot.json`
const tipFile = path.join(META, name(tip.idx))

/* The previous snapshot is the newest one *below* the tip — snapshots were
 * not recorded for every migration, so it is not necessarily idx - 1. */
const previous = fs
  .readdirSync(META)
  .filter((f) => /^\d{4}_snapshot\.json$/.test(f) && f !== name(tip.idx))
  .sort()
  .at(-1)
const prevId = previous
  ? (JSON.parse(fs.readFileSync(path.join(META, previous), 'utf8')) as { id: string }).id
  : '00000000-0000-0000-0000-000000000000'

const snapshot = generateDrizzleJson(schema as Record<string, unknown>, prevId) as { id: string; prevId: string }
if (fs.existsSync(tipFile)) {
  /* Keep the recorded id so a re-run changes nothing that did not change. */
  snapshot.id = (JSON.parse(fs.readFileSync(tipFile, 'utf8')) as { id: string }).id
}

fs.writeFileSync(tipFile, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`db:snapshot — wrote meta/${name(tip.idx)} for ${tip.tag} (prev ${previous ?? 'none'})`)
