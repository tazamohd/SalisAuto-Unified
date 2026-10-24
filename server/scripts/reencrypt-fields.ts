/** Key rotation for the sealed identifier columns (OC-02).
 *
 *  Rewrites every sealed value under the current primary key, so that an old
 *  key can be retired from `FIELD_ENCRYPTION_KEYS` without making the rows it
 *  wrote unreadable.
 *
 *      npm run db:reencrypt -- --dry-run   # what would move, writes nothing
 *      npm run db:reencrypt                # rewrites under the primary key
 *
 *  ## The procedure this script is step 3 of
 *
 *    1. Generate a key: `openssl rand -base64 32`.
 *    2. Add it *beside* the old one and point the primary at it:
 *       `FIELD_ENCRYPTION_KEYS=1:<old>,2:<new>`,
 *       `FIELD_ENCRYPTION_KEY_VERSION=2`. Deploy. Reads still work — every
 *       row names the version it was written under — and new writes use 2.
 *    3. Run this script. Every row that still names 1 is rewritten as 2.
 *    4. Only now drop `1:<old>` from the variable, and deploy again.
 *
 *  Dropping the old key before step 3 finishes is the one unrecoverable
 *  mistake available here: those rows then name a key nobody has. Step 4 is
 *  why this script tells you how many rows remain under each version when it
 *  is done rather than just saying "ok".
 *
 *  ## Blind indexes move too
 *
 *  A blind index is keyed by the same master key, so rotating the key changes
 *  it. Each table is rotated inside a **single transaction**, which is what
 *  keeps the unique index on `drivers.licence_number_bidx` honest: a half
 *  rotated column would hold the same licence under two different hashes, and
 *  the constraint would not see them as equal. Search survives the window
 *  either way — a lookup matches every configured version
 *  (`blindIndexCandidates`) — but uniqueness would not, so it is not left to
 *  chance.
 *
 *  Needs the admin connection for the same reason the backfill does: RLS is
 *  FORCE-d, and a rotation that silently reached no rows would be reported as
 *  a success and followed by step 4.
 */
import postgres from 'postgres'
import { SEALED_FIELDS, contextOf, fieldCrypto, type SealedField } from '../src/security/encrypted-fields'
import { loadDotEnvFile, loadEnv } from '../src/env'

type Sql = ReturnType<typeof postgres>

/** Rows sealed under something other than the primary version.
 *
 *  Matched on the `fc.<version>.` prefix in SQL so that the scan does not have
 *  to decrypt every row to find the few that need moving. Plaintext rows are
 *  not this script's business — `encrypt-backfill` owns those — so they are
 *  excluded and reported separately. */
function staleCondition(field: SealedField, primary: number): string {
  return `${field.column} LIKE 'fc.%' AND ${field.column} NOT LIKE 'fc.${primary}.%'`
}

interface Counts {
  rotated: number
  plaintext: number
}

async function rotateColumn(sql: Sql, field: SealedField, dryRun: boolean): Promise<Counts> {
  const crypto = fieldCrypto()
  const ctx = contextOf(field)
  const primary = crypto.primaryVersion()

  const [plaintextRow] = (await sql.unsafe(
    `SELECT count(*) AS n FROM ${field.table}
     WHERE ${field.column} IS NOT NULL AND ${field.column} <> '' AND ${field.column} NOT LIKE 'fc.%'`,
  )) as unknown as { n: string }[]
  const plaintext = Number(plaintextRow?.n ?? 0)

  const rows = (await sql.unsafe(
    `SELECT id, ${field.column} AS value FROM ${field.table}
     WHERE ${staleCondition(field, primary)}
     ORDER BY id`,
  )) as unknown as { id: string; value: string }[]

  if (rows.length === 0 || dryRun) return { rotated: rows.length, plaintext }

  /* One transaction for the whole column — see the header on why the blind
   * index cannot be left half moved. */
  await sql.begin(async (tx) => {
    for (const row of rows) {
      /* Opens under the row's own version, seals under the primary. A row
       * naming a version this process has no key for throws here, naming the
       * version and nothing else, and the transaction rolls back: better to
       * rotate nothing and say which key is missing than to rotate most of a
       * column and leave the rest stranded. */
      const plain = crypto.open(row.value, ctx)
      if (field.blindIndexColumn) {
        await tx.unsafe(
          `UPDATE ${field.table} SET ${field.column} = $1, ${field.blindIndexColumn} = $2 WHERE id = $3`,
          [crypto.seal(plain, ctx), crypto.blindIndex(plain, ctx), row.id],
        )
      } else {
        await tx.unsafe(`UPDATE ${field.table} SET ${field.column} = $1 WHERE id = $2`, [
          crypto.seal(plain, ctx),
          row.id,
        ])
      }
    }
  })
  return { rotated: rows.length, plaintext }
}

/** What is left under each key version, which is what says whether step 4 of
 *  the procedure is safe. Read from the stored prefix rather than from a
 *  counter kept by this run, so it is true even after an interrupted one. */
async function remainingByVersion(sql: Sql, field: SealedField): Promise<Map<number, number>> {
  const rows = (await sql.unsafe(
    `SELECT split_part(${field.column}, '.', 2) AS version, count(*) AS n
     FROM ${field.table}
     WHERE ${field.column} LIKE 'fc.%'
     GROUP BY 1
     ORDER BY 1`,
  )) as unknown as { version: string; n: string }[]
  return new Map(rows.map((row) => [Number(row.version), Number(row.n)]))
}

async function main(): Promise<void> {
  loadDotEnvFile()
  const config = loadEnv()
  const dryRun = process.argv.includes('--dry-run')

  if (!config.DATABASE_ADMIN_URL) {
    throw new Error(
      'DATABASE_ADMIN_URL is required: RLS is FORCE-d, so through the application role this ' +
        'script would rotate no rows and report success.',
    )
  }
  if (!config.FIELD_ENCRYPTION_KEYS.trim()) {
    throw new Error(
      'FIELD_ENCRYPTION_KEYS is not set, so there is no key to rotate to. Rotating onto the ' +
        'ephemeral development key would make every row unreadable once this script exits.',
    )
  }

  const crypto = fieldCrypto()
  const primary = crypto.primaryVersion()
  const sql = postgres(config.DATABASE_ADMIN_URL, { max: 1, onnotice: () => {} })
  try {
    console.log(
      dryRun
        ? `Dry run: counting values not yet under key version ${primary}.\n`
        : `Re-encrypting under key version ${primary}.\n`,
    )
    let stillPlaintext = 0
    for (const field of SEALED_FIELDS) {
      const { rotated, plaintext } = await rotateColumn(sql, field, dryRun)
      stillPlaintext += plaintext
      const verb = dryRun ? 'to rotate' : 'rotated'
      console.log(`  ${field.table}.${field.column}: ${rotated} ${verb}`)
      if (plaintext > 0) {
        console.log(
          `    ${plaintext} value(s) are still plaintext — run db:encrypt-backfill, not this script.`,
        )
      }
    }

    console.log('\nStored values by key version:')
    let onlyPrimary = true
    for (const field of SEALED_FIELDS) {
      const byVersion = await remainingByVersion(sql, field)
      const summary =
        byVersion.size === 0
          ? 'none'
          : [...byVersion.entries()].map(([version, n]) => `v${version}: ${n}`).join(', ')
      console.log(`  ${field.table}.${field.column}: ${summary}`)
      for (const version of byVersion.keys()) if (version !== primary) onlyPrimary = false
    }

    if (dryRun) {
      console.log('\nNothing written.')
    } else if (onlyPrimary && stillPlaintext === 0) {
      console.log(
        `\nEvery sealed value is now under version ${primary}. ` +
          'It is safe to drop the older key(s) from FIELD_ENCRYPTION_KEYS.',
      )
    } else {
      /* Deliberately an explicit refusal to bless step 4 rather than silence:
       * the failure mode being guarded against is an operator who reads "done"
       * and drops the only key that can still read some of their rows. */
      console.log(
        '\nOlder versions or plaintext remain above. Do NOT drop any key from ' +
          'FIELD_ENCRYPTION_KEYS yet.',
      )
      process.exitCode = 1
    }
  } finally {
    await sql.end({ timeout: 5 })
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
