/** One-off: seals the identifier columns in place, and proves it (OC-02).
 *
 *  `drizzle/0103` widens the columns and adds the blind index, but it cannot
 *  encrypt anything: a SQL migration has no access to the keys, and putting
 *  them there would mean key material in a file in this repository. So the
 *  data is moved by this script, once per environment, after the migration.
 *
 *      npm run db:encrypt-backfill -- --dry-run   # counts, writes nothing
 *      npm run db:encrypt-backfill                # seals in place
 *      npm run db:encrypt-backfill -- --verify    # proves no plaintext remains
 *
 *  ## In place, not into a second column
 *
 *  The alternative shape — add `iqama_number_enc`, fill it, drop the old
 *  column later — leaves the plaintext sitting in the table until somebody
 *  remembers to run the contraction, and "no plaintext left at rest" then
 *  depends on a follow-up nobody is holding. Sealing in place means the
 *  moment this script finishes there is nowhere for plaintext to be. The cost
 *  is that reads must tolerate both forms while it runs, which `openStored`
 *  does deliberately and which `--verify` is how you find out it no longer
 *  needs to.
 *
 *  ## Why it needs the admin connection
 *
 *  Every tenant's rows have to be rewritten, and RLS is FORCE-d: through the
 *  application role this script would see nothing outside a tenant context and
 *  would report "0 rows, nothing to do", which looks exactly like success.
 *  It therefore refuses to run without `DATABASE_ADMIN_URL` rather than
 *  quietly under-reaching.
 *
 *  Idempotent: a value that is already sealed is skipped, so an interrupted
 *  run is resumed by running it again. The blind index is recomputed for every
 *  row it touches, so a row sealed by an earlier run with no index still gets
 *  one.
 */
import postgres from 'postgres'
import { SEALED_FIELDS, contextOf, fieldCrypto, type SealedField } from '../src/security/encrypted-fields'
import { loadDotEnvFile, loadEnv } from '../src/env'

/** How many rows are read, sealed and written per transaction. Small enough
 *  that an interrupted run loses little and that no single statement holds a
 *  lock on a large table for long. */
const BATCH = 500

type Sql = ReturnType<typeof postgres>

/** The predicate for "this value is not sealed yet".
 *
 *  Written against the `fc.` marker rather than against a length or a charset,
 *  because that marker is the one thing a sealed value is guaranteed to carry
 *  and no licence number, iqama number or policy number begins with it. The
 *  same predicate is the verification query — which is the point: the thing
 *  the backfill looks for is exactly the thing that must afterwards return
 *  nothing. */
function plaintextPredicate(field: SealedField): string {
  return `${field.column} IS NOT NULL AND ${field.column} <> '' AND ${field.column} NOT LIKE 'fc.%'`
}

/** The query `--verify` runs and prints, per sealed column. */
function verifySql(field: SealedField): string {
  return `SELECT count(*) AS remaining FROM ${field.table} WHERE ${plaintextPredicate(field)};`
}

async function sealColumn(sql: Sql, field: SealedField, dryRun: boolean): Promise<number> {
  const crypto = fieldCrypto()
  const ctx = contextOf(field)
  let sealed = 0

  for (;;) {
    /* Re-queried each round rather than paged with OFFSET: the rows this round
     * seals no longer match the predicate, so the next round's first batch is
     * the next unsealed rows. An OFFSET would skip past rows as the set shrank
     * underneath it. */
    const rows = await sql.unsafe(
      `SELECT id, ${field.column} AS value FROM ${field.table}
       WHERE ${plaintextPredicate(field)}
       ORDER BY id
       LIMIT ${BATCH}`,
    )
    if (rows.length === 0) break
    if (dryRun) return rows.length === BATCH ? -1 : rows.length

    await sql.begin(async (tx) => {
      for (const row of rows as unknown as { id: string; value: string }[]) {
        const envelope = crypto.seal(row.value, ctx)
        if (field.blindIndexColumn) {
          await tx.unsafe(
            `UPDATE ${field.table} SET ${field.column} = $1, ${field.blindIndexColumn} = $2 WHERE id = $3`,
            [envelope, crypto.blindIndex(row.value, ctx), row.id],
          )
        } else {
          await tx.unsafe(`UPDATE ${field.table} SET ${field.column} = $1 WHERE id = $2`, [
            envelope,
            row.id,
          ])
        }
      }
    })
    sealed += rows.length
    if (rows.length < BATCH) break
  }
  return sealed
}

/** Rows that are sealed but carry no blind index — an earlier interrupted run,
 *  or a row written while `0103` was applied but before this script first ran.
 *  They are invisible to search and exempt from the uniqueness constraint
 *  until the index is filled, so they are repaired even though their
 *  confidentiality is already intact. */
async function fillMissingIndexes(sql: Sql, field: SealedField, dryRun: boolean): Promise<number> {
  if (!field.blindIndexColumn) return 0
  const crypto = fieldCrypto()
  const ctx = contextOf(field)
  const rows = await sql.unsafe(
    `SELECT id, ${field.column} AS value FROM ${field.table}
     WHERE ${field.column} LIKE 'fc.%' AND ${field.blindIndexColumn} IS NULL`,
  )
  if (rows.length === 0 || dryRun) return rows.length

  let filled = 0
  await sql.begin(async (tx) => {
    for (const row of rows as unknown as { id: string; value: string }[]) {
      /* Opened to index it. There is no way round this: a blind index is a
       * keyed hash of the plaintext, so the plaintext has to exist for a
       * moment, in this process, and is never written anywhere. */
      const plaintext = crypto.open(row.value, ctx)
      await tx.unsafe(`UPDATE ${field.table} SET ${field.blindIndexColumn} = $1 WHERE id = $2`, [
        crypto.blindIndex(plaintext, ctx),
        row.id,
      ])
      filled += 1
    }
  })
  return filled
}

async function verify(sql: Sql): Promise<boolean> {
  let clean = true
  console.log('Verifying that no plaintext remains in the sealed columns.\n')
  for (const field of SEALED_FIELDS) {
    const query = verifySql(field)
    console.log(`  ${query}`)
    const [row] = await sql.unsafe(query)
    const remaining = Number((row as unknown as { remaining: string }).remaining)
    const missingIndex = field.blindIndexColumn
      ? Number(
          (
            (await sql.unsafe(
              `SELECT count(*) AS n FROM ${field.table}
               WHERE ${field.column} LIKE 'fc.%' AND ${field.blindIndexColumn} IS NULL`,
            )) as unknown as { n: string }[]
          )[0]?.n ?? 0,
        )
      : 0
    if (remaining > 0) {
      clean = false
      console.log(`  → ${remaining} row(s) still hold plaintext. Run the backfill.\n`)
    } else if (missingIndex > 0) {
      clean = false
      console.log(`  → sealed, but ${missingIndex} row(s) have no blind index. Run the backfill.\n`)
    } else {
      console.log('  → 0 rows. Sealed.\n')
    }
  }
  return clean
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const config = loadEnv()
  const dryRun = process.argv.includes('--dry-run')
  const verifyOnly = process.argv.includes('--verify')

  if (!config.DATABASE_ADMIN_URL) {
    throw new Error(
      'DATABASE_ADMIN_URL is required: RLS is FORCE-d, so through the application role this ' +
        'script would see no rows and report success having sealed nothing.',
    )
  }
  if (!config.FIELD_ENCRYPTION_KEYS.trim()) {
    /* `fieldCrypto()` would otherwise mint an ephemeral key outside
     * production and seal every row under a key that dies with this process —
     * data loss dressed as a successful migration. */
    throw new Error(
      'FIELD_ENCRYPTION_KEYS is not set. Sealing rows under the ephemeral development key ' +
        'would make them unreadable as soon as this script exits.',
    )
  }

  const sql = postgres(config.DATABASE_ADMIN_URL, { max: 1, onnotice: () => {} })
  try {
    if (verifyOnly) {
      const clean = await verify(sql)
      if (!clean) process.exitCode = 1
      return
    }

    console.log(
      dryRun
        ? 'Dry run: counting unsealed values, writing nothing.\n'
        : `Sealing under key version ${fieldCrypto().primaryVersion()}.\n`,
    )
    for (const field of SEALED_FIELDS) {
      const target = `${field.table}.${field.column}`
      const count = await sealColumn(sql, field, dryRun)
      const indexes = await fillMissingIndexes(sql, field, dryRun)
      if (dryRun) {
        const shown = count === -1 ? `${BATCH}+` : String(count)
        console.log(`  ${target}: ${shown} value(s) to seal, ${indexes} blind index/es to fill`)
      } else {
        console.log(`  ${target}: sealed ${count}, filled ${indexes} blind index/es`)
      }
    }
    console.log(
      dryRun
        ? '\nNothing written. Re-run without --dry-run, then with --verify.'
        : '\nDone. Run with --verify to prove no plaintext remains.',
    )
  } finally {
    await sql.end({ timeout: 5 })
  }
}

main().catch((error: unknown) => {
  /* The message only — never the cause's full object, which on a driver error
   * can carry the parameters of the failing statement, and those parameters
   * are the plaintext this script exists to remove. */
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
