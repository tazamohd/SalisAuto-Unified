/** Schema compatibility between two releases — the rollback question, asked
 *  before the incident.
 *
 *      node scripts/check-schema-compat.mjs <prevServerDir> <newServerDir> [--json]
 *
 * "Can the previous release's application run against the schema the new
 * release's migrations leave behind?" `GO_LIVE_RUNBOOK.md` §9.2 answers "usually,
 * because migrations are additive by policy — verify it in the rehearsal, not
 * during the incident". This script is the first half of that verification: a
 * static verdict over exactly the migrations the release adds, produced where
 * the decision needs it (deploy pre-flight, rollback pre-flight, the
 * rehearsal). The second half — booting the previous code against the migrated
 * database and reading money and stock back — is what
 * `scripts/deploy-rehearsal.ts` does.
 *
 * Inputs are two `server/` checkouts (any two: two worktrees, two clones, a
 * release dir and the working tree). Both must carry `drizzle/`. The range is
 * every journal entry the new tree has after the old tree's tip; the journals
 * must agree up to that tip or the trees are not a release pair at all.
 *
 * A migration is *additive* when it only creates or widens: new tables, columns
 * (nullable, or with a default), indexes, constraints that accept everything
 * the older code already wrote. Additive migrations cannot break the previous
 * release, so an application rollback (redeploy the old image, keep the new
 * schema) is safe. Anything that removes, narrows or renames what older code
 * reads or writes makes the pair *incompatible*: rolling the application back
 * then requires the database restore path (`BACKUP_RESTORE_DRILL.md` §8), which
 * loses writes and needs the owner's approval (`GO_LIVE_RUNBOOK.md` §9.3).
 *
 * Judgements, deliberately conservative:
 *
 *   breaking            DROP TABLE/SCHEMA/VIEW/COLUMN, TRUNCATE, RENAME,
 *                       ALTER COLUMN … TYPE, SET NOT NULL, ADD COLUMN NOT NULL
 *                       without DEFAULT (an older INSERT omits the column).
 *   compatible, noted   ADD CONSTRAINT / CREATE INDEX / UNIQUE (they accept
 *                       everything consistent older code wrote — this is how
 *                       0137/0138 add their keys, NOT VALID by design),
 *                       CREATE OR REPLACE FUNCTION, effective ON DELETE
 *                       CASCADE in the range (a data-loss path RB-11 tracks
 *                       repo-wide; reported here so the release review sees it).
 *   safe                DROP CONSTRAINT / DROP INDEX (they only loosen), every
 *                       CREATE, every additive ALTER.
 *
 * Statement-initial matching only, comment lines stripped first: a migration
 * that *prevents* a truncation (`CREATE TRIGGER … BEFORE TRUNCATE`) must not be
 * read as one (`release-gates.mjs` migrationAudit, same lesson). A breaking
 * statement inside a `DO $$ … $$` block is not hidden by this scanner either —
 * the block's body lines still start with the SQL verb — but a dynamic EXECUTE
 * is, so those are reported as a note for a human to read.
 *
 * Exit: 0 additive, 1 incompatible (or the trees are not a pair), 2 usage/IO.
 */

/** @typedef {'breaking' | 'noted' | 'dynamic'} FindingKind */

/**
 * @typedef {object} Finding
 * @property {FindingKind} kind
 * @property {string} file
 * @property {number} line
 * @property {string} statement
 * @property {string} why
 */

/**
 * @typedef {object} RangeVerdict
 * @property {string} prevTip
 * @property {string[]} range
 * @property {false} diverged
 * @property {Finding[]} findings
 * @property {'additive' | 'incompatible'} verdict
 */

/**
 * @typedef {object} Diverged
 * @property {true} diverged
 * @property {string} reason
 */

/** The statements an older release cannot survive, each with the reason the
 *  rollback decision needs. `text` is one migration file's SQL.
 *
 *  @param {string} file
 *  @param {string} text
 *  @returns {Finding[]} */
export function scanSql(file, text) {
  const findings = []
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]
    const line = raw.trim()
    if (!line || line.startsWith('--')) continue
    const at = (kind, why, statement = line.slice(0, 120)) =>
      findings.push({ kind, file, line: i + 1, statement, why })
    /* Order matters: the most specific patterns first, so `DROP CONSTRAINT`
     * never reaches the generic DROP scan. */
    if (/^drop\s+(constraint|index)\b/i.test(line)) continue /* loosens; safe */
    if (/^drop\s+(table|schema|view|materialized\s+view|function|trigger|type|domain|sequence)\b/i.test(line)) {
      at('breaking', 'drops an object the previous release may read or write')
      continue
    }
    if (/\bdrop\s+column\b/i.test(line) || /\balter\s+table\s+.*\s+drop\s+column\b/i.test(line)) {
      at('breaking', 'removes a column the previous release writes or reads')
      continue
    }
    if (/^truncate\b/i.test(line)) {
      at('breaking', 'destroys rows; a rollback cannot un-truncate')
      continue
    }
    if (/\brename\s+(to|column)\b/i.test(line)) {
      at('breaking', 'renames what the previous release addresses by name')
      continue
    }
    if (/\balter\s+(table|column)\b[\s\S]*\b(type|set\s+data\s+type)\b/i.test(line) || /\balter\s+column\b[^;]*\btype\b/i.test(line)) {
      at('breaking', 'changes a column type; the previous release may no longer fit it')
      continue
    }
    if (/\bset\s+not\s+null\b/i.test(line)) {
      at('breaking', 'the previous release inserts this column as NULL')
      continue
    }
    if (/\badd\s+column\b/i.test(line) && /\bnot\s+null\b/i.test(line) && !/\bdefault\b/i.test(line)) {
      at('breaking', 'a NOT NULL column without a default: the previous release inserts without it')
      continue
    }
    if (/\bexecute\b/i.test(line)) {
      at('dynamic', 'dynamic SQL inside the migration; a human must read this range')
      continue
    }
    if (/^create\s+(unique\s+)?index\b/i.test(line) || /\badd\s+constraint\b/i.test(line)) {
      at('noted', 'new constraint or index: accepts everything consistent the previous release wrote')
      continue
    }
    if (/^create\s+or\s+replace\s+function\b/i.test(line)) {
      at('noted', 'replaces a function body the previous release may call')
      continue
    }
    if (/\bon\s+delete\s+cascade\b/i.test(line)) {
      at('noted', 'ON DELETE CASCADE in this range; RB-11 tracks cascades repo-wide')
      continue
    }
  }
  return findings
}

/** @typedef {{ entries: { idx: number, tag: string }[] }} JournalFile */

/** The release range: every entry the new tree adds after the old tree's tip.
 *  Refuses trees whose histories disagree up to that tip — they are not a
 *  release pair, and a silent verdict on the wrong range is worse than none.
 *
 *  @param {JournalFile} prev
 *  @param {JournalFile} neu
 *  @returns {{ prevTip: string, range: string[], diverged: false } | Diverged} */
export function compareJournals(prev, neu) {
  const prevEntries = prev.entries ?? []
  const newEntries = neu.entries ?? []
  if (!prevEntries.length) return { diverged: true, reason: 'the previous tree has an empty journal' }
  for (let i = 0; i < prevEntries.length; i += 1) {
    if (newEntries[i]?.tag !== prevEntries[i].tag) {
      return {
        diverged: true,
        reason:
          `the journals disagree at entry ${i}: previous has "${prevEntries[i].tag}", ` +
          `new has "${newEntries[i]?.tag ?? 'nothing'}" — these are not a release pair`,
      }
    }
  }
  const prevTip = prevEntries[prevEntries.length - 1].tag
  const range = newEntries.slice(prevEntries.length).map((entry) => entry.tag)
  return { prevTip, range, diverged: false }
}

/** The verdict over a range of migration files.
 *
 *  @param {string[]} range
 *  @param {Finding[]} findings
 *  @returns {RangeVerdict} */
export function verdictOf(range, findings) {
  return {
    prevTip: '',
    range,
    diverged: false,
    findings,
    verdict: findings.some((finding) => finding.kind === 'breaking') ? 'incompatible' : 'additive',
  }
}

/* ── CLI ─────────────────────────────────────────────────────────────────── */
if (process.argv[1] && process.argv[1].endsWith('check-schema-compat.mjs')) {
  const args = process.argv.slice(2)
  const json = args.includes('--json')
  const dirs = args.filter((argument) => !argument.startsWith('--'))
  const fail = (message) => {
    console.error(`check-schema-compat: ${message}`)
    console.error('usage: node scripts/check-schema-compat.mjs <prevServerDir> <newServerDir> [--json]')
    process.exit(2)
  }
  if (dirs.length !== 2) fail('exactly two server directories expected')
  const [prevDir, newDir] = dirs
  try {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const prev = JSON.parse(readFileSync(join(prevDir, 'drizzle', 'meta', '_journal.json'), 'utf8'))
    const neu = JSON.parse(readFileSync(join(newDir, 'drizzle', 'meta', '_journal.json'), 'utf8'))
    const compared = compareJournals(prev, neu)
    if (compared.diverged) fail(compared.reason)
    const findings = compared.range.flatMap((tag) =>
      scanSql(`${tag}.sql`, readFileSync(join(newDir, 'drizzle', `${tag}.sql`), 'utf8')),
    )
    const result = verdictOf(compared.range, findings)
    const record = { ...result, prevTip: compared.prevTip }
    if (json) {
      console.log(JSON.stringify(record, null, 2))
    } else {
      console.log(`schema compatibility: ${record.prevTip} -> ${compared.range.at(-1) ?? record.prevTip}`)
      console.log(`range (${compared.range.length}): ${compared.range.join(', ') || 'none'}`)
      for (const finding of findings) console.log(`  [${finding.kind}] ${finding.file}:${finding.line} ${finding.statement}`)
      console.log(`verdict: ${record.verdict}`)
      if (record.verdict === 'additive' && compared.range.length) {
        console.log('  the previous release can run on the new schema; an application rollback needs no restore')
      }
      if (record.verdict === 'incompatible') {
        console.log('  an application rollback requires the database restore path (BACKUP_RESTORE_DRILL.md section 8)')
      }
    }
    process.exit(record.verdict === 'additive' ? 0 : 1)
  } catch (error) {
    fail(`cannot read the trees — ${error && error.message ? error.message : String(error)}`)
  }
}
