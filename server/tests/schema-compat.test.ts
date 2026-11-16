/** The schema-compatibility scanner (`scripts/check-schema-compat.mjs`), pure
 *  unit: no database, no filesystem. What is asserted here is the rollback
 *  decision's vocabulary — which statements make an application rollback safe
 *  (additive) and which force the database-restore path.
 *
 *  The pairs come from this repository's own history where it matters:
 *  migrations 0137–0139 (composite NOT VALID foreign keys, a partial unique
 *  index) are the additive shape the scanner must wave through, because that is
 *  the real release range this tree ships. */
import { describe, expect, it } from 'vitest'
import { compareJournals, scanSql, verdictOf } from '../scripts/check-schema-compat.mjs'

const file = '0test_fixture.sql'

function breakingOf(sql: string) {
  return scanSql(file, sql).filter((finding) => finding.kind === 'breaking')
}

function notesOf(sql: string) {
  return scanSql(file, sql).filter((finding) => finding.kind === 'noted')
}

describe('scanSql: what breaks the previous release', () => {
  it('flags a dropped table, column and a truncate, with the file and line', () => {
    const findings = breakingOf(
      ['-- a comment that must not be read as SQL', 'DROP TABLE audit_log;', 'alter table customers', '  drop column vat_number;', 'TRUNCATE journal_lines;'].join('\n'),
    )
    expect(findings.map((finding) => finding.line)).toEqual([2, 4, 5])
    expect(findings.every((finding) => finding.file === file)).toBe(true)
  })

  it('flags renames, type changes, SET NOT NULL and a NOT NULL column without a default', () => {
    expect(breakingOf('ALTER TABLE invoices RENAME TO invoices_old;')).toHaveLength(1)
    expect(breakingOf('ALTER TABLE parts ALTER COLUMN sku TYPE varchar(40);')).toHaveLength(1)
    expect(breakingOf("ALTER TABLE payments ALTER COLUMN method SET NOT NULL;")).toHaveLength(1)
    expect(breakingOf('ALTER TABLE parts ADD COLUMN shelf text NOT NULL;')).toHaveLength(1)
    /* The same column with a default is additive: the previous release's
     * INSERT omits it and the default fills it. */
    expect(breakingOf("ALTER TABLE parts ADD COLUMN shelf text NOT NULL DEFAULT 'A1';")).toHaveLength(0)
  })

  it('does not read a migration that prevents a truncation as one', () => {
    /* release-gates.mjs migrationAudit's lesson: statement-initial matching,
     * comments stripped — `CREATE TRIGGER … BEFORE TRUNCATE` is not a
     * truncation. */
    const findings = scanSql(
      file,
      ['-- TRUNCATE mentioned in a comment is not SQL', 'CREATE TRIGGER no_truncate BEFORE TRUNCATE ON audit_log', '  FOR EACH STATEMENT EXECUTE FUNCTION refuse();'].join('\n'),
    )
    expect(findings.filter((finding) => finding.kind === 'breaking')).toHaveLength(0)
    expect(findings.some((finding) => finding.kind === 'dynamic')).toBe(true)
  })
})

describe('scanSql: what the previous release survives', () => {
  it('waves through the shape 0137/0138 actually use: composite NOT VALID foreign keys', () => {
    const sql = [
      'ALTER TABLE invoice_lines',
      '  ADD CONSTRAINT invoice_lines_invoice_fk',
      '    FOREIGN KEY ("org_id", "invoice_id") REFERENCES invoices ("org_id", "id")',
      '    ON DELETE RESTRICT NOT VALID;',
    ].join('\n')
    expect(breakingOf(sql)).toHaveLength(0)
    expect(notesOf(sql)).toHaveLength(1)
  })

  it('waves through 0139\u2019s partial unique index and plain creates', () => {
    expect(breakingOf('CREATE UNIQUE INDEX journal_entries_opening_balance_uniq\n  ON journal_entries (org_id)\n  WHERE source = \'opening_balance\' AND deleted_at IS NULL;')).toHaveLength(0)
    expect(breakingOf('CREATE TABLE opening_balance_audit (org_id text, id text);')).toHaveLength(0)
    expect(breakingOf('ALTER TABLE parts ADD COLUMN shelf text;')).toHaveLength(0)
  })

  it('treats DROP CONSTRAINT and DROP INDEX as loosening, not breaking', () => {
    expect(breakingOf('ALTER TABLE invoices DROP CONSTRAINT invoices_total_ck;')).toHaveLength(0)
    expect(breakingOf('DROP INDEX IF EXISTS parts_old_idx;')).toHaveLength(0)
  })
})

describe('compareJournals: the range must be a real release pair', () => {
  const journal = (...tags: string[]) => ({ entries: tags.map((tag, idx) => ({ idx, tag })) })

  it('returns the entries only the new tree has', () => {
    const compared = compareJournals(journal('0000_a', '0001_b'), journal('0000_a', '0001_b', '0002_c', '0003_d'))
    expect(compared).toEqual({ prevTip: '0001_b', range: ['0002_c', '0003_d'], diverged: false })
  })

  it('refuses trees whose histories disagree — they are not a pair', () => {
    const compared = compareJournals(journal('0000_a', '0001_x'), journal('0000_a', '0001_b', '0002_c'))
    expect(compared.diverged).toBe(true)
    if (compared.diverged) expect(compared.reason).toContain('0001_x')
  })

  it('an empty range (same tip) is additive by definition', () => {
    const compared = compareJournals(journal('0000_a'), journal('0000_a'))
    expect(compared.diverged).toBe(false)
    if (!compared.diverged) expect(compared.range).toEqual([])
  })
})

describe('verdictOf', () => {
  it('additive unless a breaking finding exists; notes and dynamic SQL alone do not fail it', () => {
    const note = { kind: 'noted' as const, file, line: 1, statement: 'ADD CONSTRAINT', why: '' }
    const dynamic = { kind: 'dynamic' as const, file, line: 2, statement: 'EXECUTE', why: '' }
    expect(verdictOf(['0002_c'], [note, dynamic]).verdict).toBe('additive')
    const breaking = { kind: 'breaking' as const, file, line: 3, statement: 'DROP TABLE x;', why: '' }
    expect(verdictOf(['0002_c'], [note, breaking]).verdict).toBe('incompatible')
  })
})
