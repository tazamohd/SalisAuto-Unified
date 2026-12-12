/** Migration and snapshot integrity, as a CI gate — `npm run check-migrations`.
 *
 *  This repository has been bitten by each failure below, and none of them
 *  errored at the time. That is what makes them a gate rather than a
 *  convention.
 *
 *  1. **Snapshot drift.** `drizzle/meta/` once held two snapshots against
 *     eleven journal entries, freezing the recorded state at 51 tables while
 *     `schema.ts` had 68. The next `generate` would have emitted `ADD COLUMN`s
 *     for columns that already existed, and drizzle runs pending migrations in
 *     one transaction, so the first `42701 duplicate_column` aborts the lot.
 *     It happened again after 0021: every migration since was hand-written,
 *     none recorded a snapshot, and this script — which would have said so —
 *     had been removed in the consolidation merge as "unwired".
 *  2. **An orphan migration.** `0000_lonely_black_widow.sql` sat with no
 *     journal entry for months: never applied, but reading like history. The
 *     money invariants migration was orphaned the same way by a merge that
 *     took its journal slot.
 *  3. **A broken chain.** Two snapshots claiming the same parent is how
 *     drizzle-kit itself detects a merge that collided two migrations.
 *
 *  Hand-written migrations are the norm here (RLS policies, triggers and
 *  CHECKs are SQL drizzle-kit does not model). After writing one and its
 *  journal entry, `npm run db:snapshot` records the tip; this gate then proves
 *  `drizzle-kit generate` has nothing left to write. That `src/db/schema/` also
 *  matches the database the SQL builds is proved by
 *  `tests/schema-parity.test.ts`, which needs PostgreSQL; this does not.
 *
 *  `generate` runs against a temporary copy of `drizzle/`, so a failing run
 *  never leaves a stray migration in the working tree.
 *
 *  Usage:  node scripts/check-migrations.mjs
 *  Exit:   0 clean, 1 drift found.
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const SERVER = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const DRIZZLE = path.join(SERVER, 'drizzle')
const META = path.join(DRIZZLE, 'meta')

const problems = []
const note = (msg) => problems.push(msg)
const snapshotName = (idx) => `${String(idx).padStart(4, '0')}_snapshot.json`

/* ------------------------------------------------------- 1. journal is sane */

const journalPath = path.join(META, '_journal.json')
if (!fs.existsSync(journalPath)) {
  console.error('check-migrations FAILED\n  - no drizzle/meta/_journal.json')
  process.exit(1)
}
const entries = JSON.parse(fs.readFileSync(journalPath, 'utf8')).entries ?? []
if (!entries.length) note('the journal has no entries')

entries.forEach((entry, i) => {
  if (entry.idx !== i) note(`journal entry ${i} claims idx ${entry.idx} — indexes must be contiguous from 0`)
  const prefix = entry.tag.slice(0, 4)
  if (prefix !== String(i).padStart(4, '0')) {
    note(`journal entry ${i} is tagged ${entry.tag} — its number must match its position`)
  }
})
/* Drizzle applies an entry only when its `when` is above the newest one a
 * database has recorded, so an entry not above every earlier one is skipped on
 * any database that already holds them. 0138–0155 shipped that way; see
 * scripts/migration-journal.ts. */
let newestWhen = -Infinity
for (const entry of entries) {
  if (!(entry.when > newestWhen)) {
    note(
      `journal entry ${entry.tag} has when ${entry.when}, not above ${newestWhen} before it — ` +
        'a database that already holds the earlier entries would never apply it. Give it a later `when`.',
    )
  }
  newestWhen = Math.max(newestWhen, entry.when)
}
const byPrefix = new Map()
for (const entry of entries) {
  const prefix = entry.tag.slice(0, 4)
  if (byPrefix.has(prefix)) note(`${byPrefix.get(prefix)} and ${entry.tag} share the number ${prefix}`)
  byPrefix.set(prefix, entry.tag)
}

/* -------------------------------------- 2. every journal entry has its file */

for (const entry of entries) {
  if (!fs.existsSync(path.join(DRIZZLE, `${entry.tag}.sql`))) {
    note(`the journal names ${entry.tag} but drizzle/${entry.tag}.sql is missing`)
  }
}

/* ------------------------------------ 3. no .sql file outside the journal */

const tags = new Set(entries.map((e) => e.tag))
for (const file of fs.readdirSync(DRIZZLE)) {
  if (file.endsWith('.sql') && !tags.has(file.slice(0, -4))) {
    note(
      `drizzle/${file} has no journal entry — it will never be applied. ` +
        'Delete it, or add it to the journal if it is real history.',
    )
  }
}

/* ------------------------------ 4. the tip has a snapshot; the chain holds */

const snapshots = fs
  .readdirSync(META)
  .filter((f) => /^\d{4}_snapshot\.json$/.test(f))
  .sort()
if (entries.length) {
  const tip = entries[entries.length - 1]
  if (!snapshots.includes(snapshotName(tip.idx))) {
    note(
      `the newest migration is ${tip.tag} but meta/${snapshotName(tip.idx)} does not exist, ` +
        'so the next `generate` would diff against a stale state. Run `npm run db:snapshot`.',
    )
  }
}
for (const file of snapshots) {
  const idx = Number(file.slice(0, 4))
  if (idx >= entries.length) note(`meta/${file} is past the last journal entry — a snapshot for a migration that does not exist`)
}
const parents = new Map()
const ids = new Set()
for (const file of snapshots) {
  const { id, prevId } = JSON.parse(fs.readFileSync(path.join(META, file), 'utf8'))
  if (ids.has(id)) note(`meta/${file} reuses snapshot id ${id}`)
  ids.add(id)
  if (parents.has(prevId)) {
    note(`meta/${file} and meta/${parents.get(prevId)} both descend from ${prevId} — two migrations collided in a merge`)
  }
  parents.set(prevId, file)
}

/* ---------------- 5. src/db/schema/ and the recorded state agree (cheap checks
 *   first: this is the one that shells out, so skip it if the tree is broken) */

if (!problems.length) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'check-migrations-'))
  try {
    fs.cpSync(DRIZZLE, path.join(scratch, 'drizzle'), { recursive: true })
    /* drizzle-kit prefixes `--out` with `./`, so it has to be relative. */
    const out = path.relative(SERVER, path.join(scratch, 'drizzle')).split(path.sep).join('/')
    let output = ''
    try {
      /* A fixed-shape command string rather than execFileSync with an args
       * array: on Windows `npx` is `npx.cmd`, which Node will not spawn
       * without a shell. `out` is a path this script created. */
      output = execSync(`npx drizzle-kit generate --dialect postgresql --schema ./src/db/schema --out "${out}"`, {
        cwd: SERVER,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      note(`drizzle-kit generate failed: ${String(error.stderr || error.message).split('\n').filter(Boolean).slice(-3).join(' / ')}`)
    }
    const written = fs
      .readdirSync(path.join(scratch, 'drizzle'))
      .filter((f) => f.endsWith('.sql') && !tags.has(f.slice(0, -4)))
    if (written.length || (output && !/No schema changes/i.test(output))) {
      const sql = written.length ? fs.readFileSync(path.join(scratch, 'drizzle', written[0]), 'utf8') : ''
      const preview = sql.split('\n').filter((l) => l.trim() && !l.startsWith('-->')).slice(0, 6)
      note(
        'drizzle-kit generate would write a migration, so src/db/schema/ differs from the recorded tip. ' +
          'Write the migration (and its journal entry), then `npm run db:snapshot`.' +
          (preview.length ? `\n      ${preview.join('\n      ')}` : ''),
      )
    }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true })
  }
}

/* ------------------------------------------------------------------ report */

if (problems.length) {
  console.error('check-migrations FAILED')
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log(
  `check-migrations OK — ${entries.length} migrations, journal and files in step, ` +
    `tip snapshot ${snapshotName(entries.length - 1)} present, generate reports no schema changes`,
)
