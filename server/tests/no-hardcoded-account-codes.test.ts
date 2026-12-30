/** No posting rule names an account by a literal code (finance F1-03).
 *
 *  Every automatic posting resolves its accounts by role from the
 *  organization's default-account settings (`accounting/accounts.ts`), so an
 *  accountant who maps "labour income" to 4010 moves every future invoice
 *  with it. A `'4000'` left in a posting caller would silently keep posting to
 *  the old account, which is exactly the drift this test exists to stop. The
 *  template (`templates/sa-garage.ts`) is the one file that names codes: it is
 *  the data a new organization's chart is opened from. */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '..', 'src')
const LITERAL = /'[1-6][0-9]{3}'/g

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : path.endsWith('.ts') ? [path] : []
  })
}

const POSTING_CALLERS = [
  'routes/invoices.ts',
  'routes/debit-notes.ts',
  'routes/payables.ts',
  'routes/procurement.ts',
  'modules/procurement/procurement.service.ts',
  'routes/payroll.ts',
  'routes/insurance-claims.ts',
  'routes/expenses.ts',
  'routes/finance-statements.ts',
  'routes/accounting-settings.ts',
  'zatca/service.ts',
  'writers/journal-writers.ts',
].map((file) => join(SRC, file))

/* The two files that are chart *data* rather than posting rules: the template
 * a new organization's chart is opened from, and `chart.ts`'s `BASE_CHART`, the
 * ten accounts `ensureBaseChart` adds when a tenant's books are missing them.
 * Neither chooses the account a posting lands on. */
const EXCLUDED = new Set([
  join(SRC, 'accounting', 'templates', 'sa-garage.ts'),
  join(SRC, 'accounting', 'chart.ts'),
])

const FILES = [...walk(join(SRC, 'accounting')), ...POSTING_CALLERS].filter((file) => !EXCLUDED.has(file))

describe('no hard-coded account codes in posting code', () => {
  it('covers the accounting module and every posting caller', () => {
    expect(FILES.length).toBeGreaterThan(POSTING_CALLERS.length)
    for (const file of POSTING_CALLERS) expect(statSync(file).isFile(), file).toBe(true)
  })

  it.each(FILES.map((file) => [relative(SRC, file), file]))('%s names no account code literal', (_name, file) => {
    const hits = readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, index) => [...line.matchAll(LITERAL)].map((m) => `${index + 1}: ${m[0]} — ${line.trim()}`))
    expect(hits).toEqual([])
  })
})
